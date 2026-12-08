import { resetEnvCache } from '../../config/env';
import { publicBookingClient, userClient } from '../../lib/jsynq';
import { FakeJsynq } from '../helpers/fakeJsynq';
import { userToken } from '../helpers/tokens';

describe('JSYNQ calendar client', () => {
  let jsynq: FakeJsynq;
  let owner: string;
  let workspaceId: string;
  const client = () => userClient(userToken({ id: owner, workspaceId }));

  beforeAll(async () => {
    jsynq = await new FakeJsynq().start();
    process.env.JSYNQ_API_URL = jsynq.url;
    resetEnvCache();
  });
  afterAll(() => jsynq.stop());
  beforeEach(() => {
    jsynq.reset();
    owner = jsynq.addUser('owner@example.com');
    workspaceId = jsynq.addWorkspace(owner);
  });

  it('listMeetings pages until done', async () => {
    for (let i = 0; i < 150; i += 1) {
      jsynq.calendar.meetings.push({ _id: String(i).padStart(24, '0'), workspaceId, createdBy: owner, title: `m${i}`, startTime: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(), endTime: new Date(Date.UTC(2026, 11, 1, 1, i)).toISOString() });
    }
    const got = await client().listMeetings({ startDate: '2026-12-01T00:00:00.000Z', endDate: '2026-12-31T00:00:00.000Z' });
    expect(got).toHaveLength(150);
    expect(jsynq.calls.filter((c) => c === 'GET /api/meetings')).toHaveLength(2);
  });

  it('createMeeting returns scheduledMeeting', async () => {
    const m = await client().createMeeting({ title: 'Kickoff', date: '2026-12-02T00:00:00.000Z', startTime: '2026-12-02T10:00:00.000Z', endTime: '2026-12-02T10:30:00.000Z', location: 'Rua A, 1', createVideoRoom: false });
    expect(m._id).toMatch(/^[a-f0-9]{24}$/);
    expect(m.title).toBe('Kickoff');
    expect((await client().getMeeting(m._id)).title).toBe('Kickoff');
  });

  it('public book sends no Authorization', async () => {
    const page = await client().createBookingPage({ title: 'Intro', durationMinutes: 30, timezone: 'UTC', availability: [], scheduleWindow: { mode: 'now' }, maxAdvance: { value: 30, unit: 'days' }, locationType: 'jsynq-video' });
    const booking = await publicBookingClient().book(page.token!, { startTime: '2026-12-03T09:00:00.000Z', visitorTimeZone: 'America/Sao_Paulo', answers: [{ fieldId: 'email', value: 'v@example.com' }] });
    expect(jsynq.calendar.publicAuth).toEqual([undefined]);
    expect(booking.meeting).toBeTruthy();
    expect(jsynq.calendar.meetings).toHaveLength(1);
  });

  it('sets a calendar book default level and lists the books', async () => {
    const [book] = await client().listCalendarBooks();
    expect(book!.defaultAccessLevel).toBe('none');
    await client().setCalendarBookDefaultLevel(book!.id, 'details');
    expect((await client().listCalendarBooks())[0]!.defaultAccessLevel).toBe('details');
  });

  it('manages booking pages and the agent calendar access', async () => {
    const c = client();
    const page = await c.createBookingPage({ title: 'A', durationMinutes: 30, timezone: 'UTC', availability: [], scheduleWindow: { mode: 'now' }, maxAdvance: { value: 1, unit: 'days' }, locationType: 'in-person', locationAddress: 'https://meet.example.com/x' });
    expect((await c.listBookingPages()).map((p) => p._id)).toEqual([page._id]);
    expect((await c.updateBookingPage(page._id!, { title: 'B' })).title).toBe('B');
    const agentId = 'a'.repeat(24);
    jsynq.agents.set(agentId, { id: agentId, workspaceId, name: 'Bot', description: '', systemPrompt: 'x', isActive: true, body: {} } as never);
    const access = { enabled: true, canScheduleMeetings: true, mode: 'bookingPage' as const, bookingPageId: page._id, noSlot: 'human' as const };
    await c.setAgentCalendarAccess(agentId, access);
    expect(jsynq.agents.get(agentId)).toMatchObject({ calendarAccess: access });
    await c.setAgentCalendarAccess(agentId, null);
    expect(jsynq.agents.get(agentId)).toMatchObject({ calendarAccess: null });
    await c.deleteBookingPage(page._id!);
    expect(await c.listBookingPages()).toEqual([]);
  });
});
