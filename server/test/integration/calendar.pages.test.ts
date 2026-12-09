import request from 'supertest';
import { resetEnvCache } from '../../config/env';
import { clearMembershipCache } from '../../middleware/auth';
import { EntitlementModel } from '../../modules/billing/models';
import { AgentSetupModel } from '../../modules/agents/models';
import { BookingPageRegistryModel } from '../../modules/calendar/models';
import { createApp } from '../helpers/app';
import { testDeps } from '../helpers/deps';
import { FakeJsynq } from '../helpers/fakeJsynq';
import { clearMongo, startMongo, stopMongo } from '../helpers/mongo';
import { userToken } from '../helpers/tokens';

describe('booking pages API', () => {
  let jsynq: FakeJsynq;
  const app = createApp(testDeps(), null);
  const me = 'a'.repeat(24);
  const ana = 'b'.repeat(24);
  let workspaceId: string;
  let token: string;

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
    jsynq.addUser('me@x.com', { id: me });
    jsynq.addUser('ana@x.com', { id: ana });
    workspaceId = jsynq.addWorkspace(me);
    jsynq.workspaces.get(workspaceId)!.members.push(ana);
    token = userToken({ id: me, workspaceId });
    await EntitlementModel.create({ workspaceId, tier: 'attende_growth', status: 'active', limits: { lines: 3, agents: 3, aiRepliesPerMonth: 5000, seats: 5, docs: 100 } });
  });

  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`);
  const body = (over: Record<string, unknown> = {}) => ({
    title: 'Intro call',
    durationMinutes: 30,
    timezone: 'America/Sao_Paulo',
    availability: [{ day: 1, windows: [{ start: '09:00', end: '17:00' }] }],
    maxAdvance: { value: 30, unit: 'days' },
    location: { kind: 'jsynq_video' },
    ...over,
  });
  const create = (over: Record<string, unknown> = {}) => auth(request(app).post('/api/attende/calendar/pages')).send(body(over));

  it('create registers token and returns publicUrl', async () => {
    const res = await create();
    expect(res.status).toBe(201);
    const { page } = res.body.data;
    const jp = jsynq.calendar.pages[0]!;
    expect(page.token).toBe(jp.token);
    expect(page.publicUrl).toBe(`http://app.test/agendar/${jp.token}`);
    expect(page.location).toEqual({ kind: 'jsynq_video' });
    expect(page.ownerId).toBe(me);
    expect(jp).toMatchObject({ scheduleWindow: { mode: 'now' }, visibility: 'workspace', calendarOwnerId: me, locationType: 'jsynq-video' });
    const row = await BookingPageRegistryModel.findOne({ token: jp.token }).lean();
    expect(row).toMatchObject({ bookingPageId: jp._id, workspaceId, createdBy: me });
  });

  it('create sends name, e-mail and a required WhatsApp phone field, and a booking carries the phone', async () => {
    const res = await create();
    expect(res.status).toBe(201);
    const jp = jsynq.calendar.pages[0]!;
    const fields = jp.fields as Array<Record<string, unknown>>;
    expect(fields.map((f) => [f.type, f.role ?? null, f.required])).toEqual([
      ['short-text', 'name', true],
      ['email', 'email', true],
      ['phone', null, true],
    ]);
    expect(fields[2]).toMatchObject({ label: 'WhatsApp', isDefault: false });
    const booked = await request(app)
      .post(`/api/attende/public/booking/${jp.token}/book`)
      .set('x-forwarded-for', '10.77.0.1')
      .send({ startTime: '2030-01-07T13:00:00.000Z', visitorTimeZone: 'Europe/Lisbon', name: 'Vera', email: 'vera@x.com', phone: '+351900000000' });
    expect(booked.status).toBe(201);
    const answers = jsynq.calendar.bookBodies[0]!.answers as Array<{ fieldId: string; value: string }>;
    expect(answers).toEqual([
      { fieldId: String(fields[0]!._id), value: 'Vera' },
      { fieldId: String(fields[1]!._id), value: 'vera@x.com' },
      { fieldId: String(fields[2]!._id), value: '+351900000000' },
    ]);
  });

  it('the fake seeds JSYNQ default fields (name + e-mail, no phone) when none are sent', async () => {
    const res = await request(jsynq.url).post('/api/booking-pages').set('Authorization', `Bearer ${token}`).send({ title: 'Raw' });
    expect(res.status).toBe(201);
    const seeded = jsynq.calendar.pages[0]!.fields as Array<Record<string, unknown>>;
    expect(seeded.map((f) => [f.type, f.role])).toEqual([
      ['short-text', 'name'],
      ['email', 'email'],
    ]);
  });

  it('own link is stored as in-person + url', async () => {
    const res = await create({ location: { kind: 'link', url: 'https://meet.example.com/x' } });
    expect(res.status).toBe(201);
    expect(jsynq.calendar.pages[0]).toMatchObject({ locationType: 'in-person', locationAddress: 'https://meet.example.com/x' });
    expect(res.body.data.page.location).toEqual({ kind: 'link', url: 'https://meet.example.com/x' });
  });

  it('rejects an http link before calling JSYNQ', async () => {
    const res = await create({ location: { kind: 'link', url: 'http://x.com' } });
    expect(res.status).toBe(400);
    expect(jsynq.calendar.pages).toHaveLength(0);
  });

  it('owner and members are sent as calendarOwnerId and availabilityMemberIds', async () => {
    await create({ ownerId: ana, memberIds: [me, ana] });
    expect(jsynq.calendar.pages[0]).toMatchObject({ calendarOwnerId: ana, availabilityMemberIds: [me, ana] });
  });

  /** A page made in JSYNQ itself (not through the Attende), so the registry has no row for it. */
  const jsynqOnlyPage = (over: Record<string, unknown> = {}) => {
    const p = { _id: 'd'.repeat(24), token: 'foreign', workspaceId, owner: me, isActive: true, title: 'Made in JSYNQ', locationType: 'jsynq-video', durationMinutes: 30, timezone: 'UTC', availability: [], maxAdvance: { value: 1, unit: 'days' }, ...over };
    jsynq.calendar.pages.push(p);
    return p;
  };

  it('list shows the pages the workspace already has in JSYNQ and registers their tokens', async () => {
    await create({ title: 'Mine' });
    jsynqOnlyPage();
    const res = await auth(request(app).get('/api/attende/calendar/pages'));
    expect(res.status).toBe(200);
    expect(res.body.data.pages.map((p: { title: string }) => p.title).sort()).toEqual(['Made in JSYNQ', 'Mine']);
    const adopted = res.body.data.pages.find((p: { title: string }) => p.title === 'Made in JSYNQ');
    expect(adopted).toMatchObject({ id: 'd'.repeat(24), token: 'foreign', publicUrl: 'http://app.test/agendar/foreign', ownerId: me });
    expect(await BookingPageRegistryModel.findOne({ bookingPageId: 'd'.repeat(24) }).lean()).toMatchObject({ token: 'foreign', workspaceId, createdBy: me });
    // Once registered it behaves like an Attende page: open, editable, and its public link works.
    expect((await auth(request(app).get(`/api/attende/calendar/pages/${'d'.repeat(24)}`))).status).toBe(200);
    expect((await auth(request(app).patch(`/api/attende/calendar/pages/${'d'.repeat(24)}`)).send({ title: 'Renamed' })).body.data.page.title).toBe('Renamed');
    expect((await request(app).get('/api/attende/public/booking/foreign').set('x-forwarded-for', '10.77.0.2')).status).toBe(200);
  });

  it('listing twice keeps one registry row per JSYNQ page', async () => {
    jsynqOnlyPage();
    await auth(request(app).get('/api/attende/calendar/pages'));
    const res = await auth(request(app).get('/api/attende/calendar/pages'));
    expect(res.body.data.pages).toHaveLength(1);
    expect(await BookingPageRegistryModel.countDocuments({ bookingPageId: 'd'.repeat(24) })).toBe(1);
  });

  it("list leaves out a JSYNQ page whose id is registered to another workspace", async () => {
    await BookingPageRegistryModel.create({ token: 'foreign', bookingPageId: 'd'.repeat(24), workspaceId: 'f'.repeat(24), createdBy: ana });
    jsynqOnlyPage();
    const res = await auth(request(app).get('/api/attende/calendar/pages'));
    expect(res.status).toBe(200);
    expect(res.body.data.pages).toEqual([]);
    expect(await BookingPageRegistryModel.findOne({ bookingPageId: 'd'.repeat(24) }).lean()).toMatchObject({ workspaceId: 'f'.repeat(24) });
  });

  it('create removes the JSYNQ page when the registry insert fails', async () => {
    const spy = jest.spyOn(BookingPageRegistryModel, 'create').mockRejectedValueOnce(new Error('db down') as never);
    const res = await create();
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(jsynq.calendar.pages).toHaveLength(0);
  });

  it('delete still drops the registry row when JSYNQ says 404', async () => {
    await BookingPageRegistryModel.create({ token: 'gone', bookingPageId: 'e'.repeat(24), workspaceId, createdBy: me });
    const res = await auth(request(app).delete(`/api/attende/calendar/pages/${'e'.repeat(24)}`));
    expect(res.status).toBe(204);
    expect(await BookingPageRegistryModel.countDocuments()).toBe(0);
  });

  it("patch on another workspace's page returns 404 PAGE_NOT_FOUND", async () => {
    jsynq.calls = [];
    await BookingPageRegistryModel.create({ token: 't1', bookingPageId: 'e'.repeat(24), workspaceId: 'f'.repeat(24), createdBy: ana });
    const res = await auth(request(app).patch(`/api/attende/calendar/pages/${'e'.repeat(24)}`)).send({ title: 'x' });
    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).toContain('PAGE_NOT_FOUND');
    expect(jsynq.calls.some((c) => c.includes('/api/booking-pages'))).toBe(false);
  });

  it('patch sends a partial update', async () => {
    const id = (await create()).body.data.page.id;
    const res = await auth(request(app).patch(`/api/attende/calendar/pages/${id}`)).send({ title: 'New', isActive: false, location: { kind: 'in_person', address: 'Rua A, 1' } });
    expect(res.status).toBe(200);
    expect(res.body.data.page).toMatchObject({ title: 'New', isActive: false, location: { kind: 'in_person', address: 'Rua A, 1' } });
    expect(jsynq.calendar.pages[0]).toMatchObject({ title: 'New', isActive: false, locationType: 'in-person', locationAddress: 'Rua A, 1', durationMinutes: 30 });
  });

  it('delete removes registry row', async () => {
    const id = (await create()).body.data.page.id;
    const res = await auth(request(app).delete(`/api/attende/calendar/pages/${id}`));
    expect(res.status).toBe(204);
    expect(jsynq.calendar.pages).toHaveLength(0);
    expect(await BookingPageRegistryModel.countDocuments()).toBe(0);
    expect((await auth(request(app).get('/api/attende/calendar/pages'))).body.data.pages).toEqual([]);
  });

  /** An Attende agent scheduling through `pageId` (JSYNQ agent in bookingPage mode). */
  const agentOn = async (pageId: string, agentId: string, ws = workspaceId) => {
    jsynq.agents.set(agentId, { id: agentId, workspaceId: ws, name: 'A', description: '', systemPrompt: 'p', isActive: true, body: {}, calendarAccess: { enabled: true, mode: 'bookingPage', bookingPageId: pageId } } as never);
    return AgentSetupModel.create({ workspaceId: ws, agentId, templateKey: 'receptionist', form: {}, clientRequestId: `req-${agentId}`, state: 'ready', createdBy: me, calendarBookingPageId: pageId });
  };
  const accessOf = (agentId: string) => (jsynq.agents.get(agentId) as { calendarAccess?: unknown } | undefined)?.calendarAccess;

  it('switching a page off turns scheduling off on the agents that use it', async () => {
    const id = (await create()).body.data.page.id;
    const other = (await create({ title: 'Other' })).body.data.page.id;
    const a1 = await agentOn(id, 'agent-1');
    const a2 = await agentOn(other, 'agent-2');
    const res = await auth(request(app).patch(`/api/attende/calendar/pages/${id}`)).send({ isActive: false });
    expect(res.status).toBe(200);
    expect(accessOf('agent-1')).toBeNull();
    expect((await AgentSetupModel.findById(a1._id).lean())?.calendarBookingPageId).toBeNull();
    expect(accessOf('agent-2')).toMatchObject({ bookingPageId: other });
    expect((await AgentSetupModel.findById(a2._id).lean())?.calendarBookingPageId).toBe(other);
  });

  it('an edit that keeps the page on leaves its agents alone', async () => {
    const id = (await create()).body.data.page.id;
    await agentOn(id, 'agent-1');
    await auth(request(app).patch(`/api/attende/calendar/pages/${id}`)).send({ title: 'New', isActive: true });
    expect(accessOf('agent-1')).toMatchObject({ bookingPageId: id });
  });

  it('deleting a page turns scheduling off on its agents; a JSYNQ failure is logged, not blocking', async () => {
    const id = (await create()).body.data.page.id;
    const a1 = await agentOn(id, 'agent-1');
    const a2 = await agentOn(id, 'agent-gone');
    jsynq.agents.delete('agent-gone');
    const res = await auth(request(app).delete(`/api/attende/calendar/pages/${id}`));
    expect(res.status).toBe(204);
    expect(accessOf('agent-1')).toBeNull();
    expect((await AgentSetupModel.findById(a1._id).lean())?.calendarBookingPageId).toBeNull();
    // JSYNQ refused (agent gone): the id stays, so the agent editor shows the "page no longer exists" warning.
    expect((await AgentSetupModel.findById(a2._id).lean())?.calendarBookingPageId).toBe(id);
  });

  it('crm stage is sent as crmIntegration', async () => {
    const crm = { projectId: 'p'.repeat(1), boardId: 'b1', columnId: 'c1' };
    const res = await create({ crm });
    expect(jsynq.calendar.pages[0]!.crmIntegration).toEqual({ enabled: true, ...crm });
    expect(res.body.data.page.crm).toEqual(crm);
    await create({ title: 'No crm' });
    expect(jsynq.calendar.pages[1]!.crmIntegration).toBeUndefined();
  });

  it('validates the body', async () => {
    expect((await create({ title: '' })).status).toBe(400);
    expect((await create({ durationMinutes: 2 })).status).toBe(400);
    expect((await create({ availability: [{ day: 9, windows: [] }] })).status).toBe(400);
    expect((await create({ timezone: 'Not/AZone' })).status).toBe(400);
    expect(jsynq.calendar.pages).toHaveLength(0);
  });
});
