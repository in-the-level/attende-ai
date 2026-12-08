import request from 'supertest';
import { resetEnvCache } from '../../config/env';
import { clearSharingBackoff } from '../../modules/calendar/events';
import { clearMembershipCache } from '../../middleware/auth';
import { log } from '../../lib/logger';
import { EntitlementModel } from '../../modules/billing/models';
import { BookingRecordModel, TeamSharingModel } from '../../modules/calendar/models';
import { createApp } from '../helpers/app';
import { testDeps } from '../helpers/deps';
import { FakeJsynq } from '../helpers/fakeJsynq';
import { clearMongo, startMongo, stopMongo } from '../helpers/mongo';
import { userToken } from '../helpers/tokens';

describe('company calendar events', () => {
  let jsynq: FakeJsynq;
  const app = createApp(testDeps(), null);
  const me = 'a'.repeat(24);
  const ana = 'b'.repeat(24);
  const caio = 'c'.repeat(24);
  let workspaceId: string;
  let token: string;
  const FROM = '2026-12-01T00:00:00.000Z';
  const TO = '2026-12-31T00:00:00.000Z';

  beforeAll(async () => {
    await startMongo();
    jsynq = await new FakeJsynq().start();
    process.env.JSYNQ_API_URL = jsynq.url;
    resetEnvCache();
  });
  afterAll(async () => {
    await jsynq.stop();
    await stopMongo();
  });
  beforeEach(async () => {
    await clearMongo();
    jsynq.reset();
    clearMembershipCache();
    clearSharingBackoff();
    jsynq.addUser('me@x.com', { id: me });
    jsynq.addUser('ana@x.com', { id: ana });
    jsynq.addUser('caio@x.com', { id: caio });
    workspaceId = jsynq.addWorkspace(me);
    jsynq.workspaces.get(workspaceId)!.members.push(ana, caio);
    jsynq.crm.users.push(
      { id: me, name: 'Me', email: 'me@x.com', image: null },
      { id: ana, name: 'Ana', email: 'ana@x.com', image: null },
      { id: caio, name: 'Caio', email: 'caio@x.com', image: null }
    );
    token = userToken({ id: me, workspaceId });
    await EntitlementModel.create({ workspaceId, tier: 'attende_growth', status: 'active', limits: { lines: 3, agents: 3, aiRepliesPerMonth: 5000, seats: 5, docs: 100 } });
  });

  const get = (path: string) => request(app).get(path).set('Authorization', `Bearer ${token}`);
  const list = () => get(`/api/attende/calendar/events?from=${FROM}&to=${TO}`);
  const meeting = (over: Record<string, unknown> = {}) => {
    const m = { _id: String(jsynq.calendar.meetings.length + 1).padStart(24, '0'), workspaceId, createdBy: me, title: 'Sync', startTime: '2026-12-02T10:00:00.000Z', endTime: '2026-12-02T10:30:00.000Z', ...over };
    jsynq.calendar.meetings.push(m as never);
    return m;
  };
  const book = (owner: string, level: 'none' | 'busy' | 'details') => {
    jsynq.calendar.books.push({ id: owner.slice(0, 23) + 'f', workspaceId, owner, name: null, color: '#fff', isDefault: true, defaultAccessLevel: level });
  };

  it("lists colleagues' events with collaboratorIds", async () => {
    meeting({ createdBy: ana, title: 'Ana 1:1' });
    const res = await list();
    expect(res.status).toBe(200);
    expect(res.body.data.events.map((e: { title: string }) => e.title)).toEqual(['Ana 1:1']);
    const q = jsynq.calendar.meetingQueries.at(-1)!;
    expect(String(q.collaboratorIds).split(',').sort()).toEqual([me, ana, caio].sort());
  });

  it('sets default sharing to details once, only when none', async () => {
    book(me, 'none');
    book(ana, 'busy');
    await list();
    const level = (o: string) => jsynq.calendar.books.find((b) => b.owner === o)!.defaultAccessLevel;
    expect(level(me)).toBe('details');
    expect(level(ana)).toBe('busy');
    expect(await TeamSharingModel.countDocuments({ workspaceId })).toBe(3);
    const patches = () => jsynq.calls.filter((c) => c.startsWith('PATCH /api/meetings/calendar-books'));
    const before = patches().length;
    expect(before).toBe(2); // me (none) and caio (created as none by the fake)
    await list();
    expect(patches()).toHaveLength(before);
  });

  it('sharing failure for one member does not fail the list', async () => {
    jsynq.workspaces.get(workspaceId)!.members = [me, caio];
    meeting({ title: 'Mine' });
    const res = await list();
    expect(res.status).toBe(200);
    expect(res.body.data.events).toHaveLength(1);
    expect(await TeamSharingModel.countDocuments({ workspaceId, userId: ana })).toBe(0);
  });

  it('maps a redacted meeting', async () => {
    meeting({ createdBy: ana, isRedacted: true, title: undefined });
    const [e] = (await list()).body.data.events;
    expect(e).toMatchObject({ busyOnly: true, editable: false, ownerId: ana });
    expect(typeof e.title).toBe('string');
  });

  it('lists the owner and visibleFor as memberIds, deduped', async () => {
    meeting({ createdBy: me, visibleFor: [me, ana, ana, caio] });
    const [e] = (await list()).body.data.events;
    expect(e.memberIds).toEqual([me, ana, caio]);
  });

  it('a redacted meeting keeps its owner in memberIds', async () => {
    meeting({ createdBy: ana, isRedacted: true, title: undefined });
    const [e] = (await list()).body.data.events;
    expect(e.memberIds).toEqual([ana]);
  });

  it('maps an all-day meeting', async () => {
    meeting({ startTime: '2026-12-03T00:00:00.000Z', endTime: 'All day' });
    const [e] = (await list()).body.data.events;
    expect(e).toMatchObject({ allDay: true, editable: true });
  });

  it('origin from booking record and agentThreadId', async () => {
    const a = meeting({ title: 'a' });
    meeting({ title: 'b', agentThreadId: 'thread1' });
    meeting({ title: 'c' });
    await BookingRecordModel.create({ meetingId: a._id, bookingPageId: 'p1', workspaceId, at: new Date() });
    const events = (await list()).body.data.events as Array<{ title: string; origin: string }>;
    expect(Object.fromEntries(events.map((e) => [e.title, e.origin]))).toEqual({ a: 'booking_page', b: 'agent', c: 'team' });
  });

  it('creates an in-person event with createVideoRoom false', async () => {
    const res = await request(app).post('/api/attende/calendar/events').set('Authorization', `Bearer ${token}`).send({
      title: 'Visit', start: '2026-12-04T14:00:00.000Z', end: '2026-12-04T15:00:00.000Z', location: { kind: 'in_person', address: 'Rua A, 1' }, guestEmails: ['g@x.com'], memberIds: [ana],
    });
    expect(res.status).toBe(201);
    expect(res.body.data.event).toMatchObject({ title: 'Visit', location: { kind: 'in_person', address: 'Rua A, 1' }, editable: true });
    const stored = jsynq.calendar.meetings[0]!;
    expect(stored).toMatchObject({ location: 'Rua A, 1', createVideoRoom: false, invitees: [ana], outsideInvitees: ['g@x.com'] });
    expect(stored.room).toBeUndefined();
  });

  it('PATCH/DELETE by non-creator → 403 EVENT_NOT_EDITABLE', async () => {
    const m = meeting({ createdBy: ana });
    const patch = await request(app).patch(`/api/attende/calendar/events/${m._id}`).set('Authorization', `Bearer ${token}`).send({ title: 'x' });
    expect(patch.status).toBe(403);
    expect(patch.body.reference).toBe('EVENT_NOT_EDITABLE');
    const del = await request(app).delete(`/api/attende/calendar/events/${m._id}`).set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(403);
    expect(del.body.reference).toBe('EVENT_NOT_EDITABLE');
  });

  it('PATCH and DELETE by the creator', async () => {
    const m = meeting({});
    const patch = await request(app).patch(`/api/attende/calendar/events/${m._id}`).set('Authorization', `Bearer ${token}`).send({ title: 'Renamed' });
    expect(patch.status).toBe(200);
    expect(patch.body.data.event.title).toBe('Renamed');
    const del = await request(app).delete(`/api/attende/calendar/events/${m._id}`).set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(204);
    expect(jsynq.calendar.meetings).toHaveLength(0);
  });

  it('range over 62 days → 400 RANGE_INVALID', async () => {
    const res = await get('/api/attende/calendar/events?from=2026-01-01T00:00:00.000Z&to=2026-04-01T00:00:00.000Z');
    expect(res.status).toBe(400);
    expect(res.body.reference).toBe('RANGE_INVALID');
    expect((await get('/api/attende/calendar/events?from=nope&to=2026-04-01T00:00:00.000Z')).body.reference).toBe('RANGE_INVALID');
  });

  it('lists the workspace members', async () => {
    const res = await get('/api/attende/calendar/members');
    expect(res.body.data.members.map((m: { id: string }) => m.id)).toEqual([me, ana, caio]);
  });

  const patchEvent = (id: string, body: Record<string, unknown>) => request(app).patch(`/api/attende/calendar/events/${id}`).set('Authorization', `Bearer ${token}`).send(body);

  it('PATCH to in-person sends location and room null, never createVideoRoom', async () => {
    const m = meeting({ room: 'r1' });
    const res = await patchEvent(m._id, { location: { kind: 'in_person', address: 'Rua B, 2' } });
    expect(res.status).toBe(200);
    expect(jsynq.calendar.meetingPuts.at(-1)).toEqual({ title: 'Sync', date: m.startTime, startTime: m.startTime, endTime: m.endTime, location: 'Rua B, 2', room: null });
  });

  it('PATCH to a link sends the url and room null', async () => {
    const m = meeting({ room: 'r1' });
    await patchEvent(m._id, { location: { kind: 'link', url: 'https://meet.example.com/x' } });
    expect(jsynq.calendar.meetingPuts.at(-1)).toMatchObject({ location: 'https://meet.example.com/x', room: null });
    expect(jsynq.calendar.meetingPuts.at(-1)).not.toHaveProperty('createVideoRoom');
  });

  it('PATCH to video on an event without a room is 400 LOCATION_INVALID', async () => {
    const m = meeting({ location: 'Rua A' });
    const res = await patchEvent(m._id, { location: { kind: 'jsynq_video' } });
    expect(res.status).toBe(400);
    expect(res.body.reference).toBe('LOCATION_INVALID');
    expect(jsynq.calendar.meetingPuts).toHaveLength(0);
  });

  it('PATCH keeping video on an event with a room sends nothing location-related', async () => {
    const m = meeting({ room: 'r1' });
    await patchEvent(m._id, { title: 'New', location: { kind: 'jsynq_video' } });
    const put = jsynq.calendar.meetingPuts.at(-1)!;
    expect(put).toEqual({ title: 'New', date: m.startTime, startTime: m.startTime, endTime: m.endTime });
  });

  it('normalises a populated cardId to its id', async () => {
    const card = 'd'.repeat(24);
    meeting({ title: 'a', cardId: { _id: card, title: 'Deal', slug: 'deal' } });
    meeting({ title: 'b', cardId: 'e'.repeat(24) });
    const events = (await list()).body.data.events as Array<{ title: string; cardId: string }>;
    expect(Object.fromEntries(events.map((e) => [e.title, e.cardId]))).toEqual({ a: card, b: 'e'.repeat(24) });
  });

  it('does not retry a failing member on an immediate second GET', async () => {
    jsynq.workspaces.get(workspaceId)!.members = [me, caio];
    await list();
    const calls = () => jsynq.calls.filter((c) => c === 'GET /api/meetings/calendar-books').length;
    const before = calls();
    await list();
    expect(calls()).toBe(before);
    expect(await TeamSharingModel.countDocuments({ workspaceId, userId: ana })).toBe(0);
  });

  it('maps busy items: owner from visibleFor, deduped by owner and time', async () => {
    meeting({ _id: 'f'.repeat(24), isRedacted: true, createdBy: undefined, visibleFor: [ana], title: undefined });
    meeting({ _id: '9'.repeat(24), isRedacted: true, createdBy: undefined, visibleFor: [ana], title: undefined });
    meeting({ _id: '8'.repeat(24), isRedacted: true, createdBy: undefined, visibleFor: [caio], title: undefined });
    const events = (await list()).body.data.events as Array<{ ownerId: string }>;
    expect(events.map((e) => e.ownerId).sort()).toEqual([ana, caio].sort());
  });

  it('a member filter keeps only meetings of those members (JSYNQ always adds the requester)', async () => {
    meeting({ createdBy: me, title: 'Mine' });
    meeting({ createdBy: ana, title: 'Ana 1:1' });
    meeting({ _id: 'e'.repeat(24), isRedacted: true, createdBy: undefined, visibleFor: [ana], title: undefined, startTime: '2026-12-03T10:00:00.000Z', endTime: '2026-12-03T10:30:00.000Z' });
    meeting({ createdBy: caio, title: 'Caio' });
    const res = await get(`/api/attende/calendar/events?from=${FROM}&to=${TO}&memberIds=${ana}`);
    expect(res.status).toBe(200);
    const events = res.body.data.events as Array<{ title: string; ownerId: string }>;
    expect(events.map((e) => e.ownerId)).toEqual([ana, ana]);
    expect(events.map((e) => e.title)).toEqual(['Ana 1:1', '']);
  });

  it('sends at most 50 collaboratorIds (JSYNQ keeps the first 50) and logs the cap', async () => {
    const extra = Array.from({ length: 60 }, (_, i) => (i + 10).toString(16).padStart(24, '0'));
    jsynq.workspaces.get(workspaceId)!.members.push(...extra);
    jsynq.crm.users.push(...extra.map((id) => ({ id, name: id, email: `${id}@x.com`, image: null })));
    await TeamSharingModel.insertMany([me, ana, caio, ...extra].map((userId) => ({ workspaceId, userId, bookId: 'none', doneAt: new Date() })));
    const warn = jest.spyOn(log, 'warn');
    const res = await list();
    expect(res.status).toBe(200);
    expect(String(jsynq.calendar.meetingQueries.at(-1)!.collaboratorIds).split(',')).toHaveLength(50);
    expect(warn).toHaveBeenCalledWith('calendar.members_capped', expect.objectContaining({ workspaceId, requested: 63, sent: 50 }));
    warn.mockRestore();
  });
});
