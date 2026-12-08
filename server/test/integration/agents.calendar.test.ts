import { resetEnvCache } from '../../config/env';
import { userClient } from '../../lib/jsynq';
import { BookingPageRegistryModel } from '../../modules/calendar/models';
import { EntitlementModel } from '../../modules/billing/models';
import { AgentSetupModel } from '../../modules/agents/models';
import { jsynqAgentPorts } from '../../modules/agents/ports';
import { AgentService } from '../../modules/agents/service';
import { FakeJsynq } from '../helpers/fakeJsynq';
import { clearMongo, startMongo, stopMongo } from '../helpers/mongo';
import { userToken } from '../helpers/tokens';

const form = {
  businessName: 'Loja Azul',
  businessDescription: 'Loja de roupas no centro da cidade.',
  handoff: { triggers: [], keywords: [] },
  receptionist: { faqs: [{ question: 'Abrem sábado?', answer: 'Sim, até 13h.' }], policies: [] },
};

describe('agent scheduling through a booking page', () => {
  let jsynq: FakeJsynq;
  let workspaceId: string;
  let userId: string;
  let service: AgentService;
  let sessionA: string;
  let setupId: string;
  let jsynqAgentId: string;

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
    userId = 'a'.repeat(24);
    jsynq.addUser('o@x.com', { id: userId });
    workspaceId = jsynq.addWorkspace(userId);
    await EntitlementModel.create({ workspaceId, tier: 'attende_growth', status: 'active', limits: { lines: 3, agents: 3, aiRepliesPerMonth: 5000, seats: 5, docs: 100 } });
    sessionA = jsynq.addSession(workspaceId);
    service = new AgentService(jsynqAgentPorts(userClient(userToken({ id: userId, workspaceId })), workspaceId));
    const { view } = await service.createFromTemplate(ctx(), { templateKey: 'receptionist', form, lines: [{ channel: 'whatsapp', sessionId: sessionA }], clientRequestId: 'cal-00001' });
    setupId = view.id;
    jsynqAgentId = view.agentId;
  });
  const ctx = () => ({ workspaceId, userId });
  /** A page the Attende registered; in this workspace it also exists (active) in JSYNQ. */
  const register = (bookingPageId: string, ws = workspaceId) => {
    if (ws === workspaceId) jsynq.calendar.pages.push({ _id: bookingPageId, token: `tok-${bookingPageId}`, workspaceId: ws, owner: userId, isActive: true, title: bookingPageId });
    return BookingPageRegistryModel.create({ token: `tok-${bookingPageId}`, bookingPageId, workspaceId: ws, createdBy: userId });
  };
  const calendarAccess = () => (jsynq.agents.get(jsynqAgentId) as { calendarAccess?: unknown } | undefined)?.calendarAccess;

  it('turning scheduling on sends calendarAccess bookingPage mode', async () => {
    await register('page-1');
    const view = await service.patchSetup(ctx(), setupId, { form, calendar: { bookingPageId: 'page-1' } });
    expect(calendarAccess()).toEqual({ enabled: true, canScheduleMeetings: true, mode: 'bookingPage', bookingPageId: 'page-1', noSlot: 'human' });
    expect(view.calendar).toEqual({ bookingPageId: 'page-1' });
    expect((await AgentSetupModel.findById(setupId).lean())?.calendarBookingPageId).toBe('page-1');
  });

  it('turning off sends null', async () => {
    await register('page-1');
    await service.patchSetup(ctx(), setupId, { form, calendar: { bookingPageId: 'page-1' } });
    const view = await service.patchSetup(ctx(), setupId, { form, calendar: { bookingPageId: null } });
    expect(calendarAccess()).toBeNull();
    expect(view.calendar).toEqual({ bookingPageId: null });
    expect((await AgentSetupModel.findById(setupId).lean())?.calendarBookingPageId).toBeNull();
  });

  it('unknown page → 400 BOOKING_PAGE_UNKNOWN', async () => {
    await register('page-other', 'b'.repeat(24));
    await expect(service.patchSetup(ctx(), setupId, { form, calendar: { bookingPageId: 'page-other' } })).rejects.toMatchObject({ status: 400, reference: 'BOOKING_PAGE_UNKNOWN' });
    await expect(service.patchSetup(ctx(), setupId, { form, calendar: { bookingPageId: 'nope' } })).rejects.toMatchObject({ status: 400, reference: 'BOOKING_PAGE_UNKNOWN' });
    expect(calendarAccess()).toBeUndefined();
    expect((await AgentSetupModel.findById(setupId).lean())?.calendarBookingPageId).toBeUndefined();
  });

  it('inactive page → 400 BOOKING_PAGE_INACTIVE, nothing sent to JSYNQ', async () => {
    await register('page-off');
    jsynq.calendar.pages.find((p) => p._id === 'page-off')!.isActive = false;
    await expect(service.patchSetup(ctx(), setupId, { form, calendar: { bookingPageId: 'page-off' } })).rejects.toMatchObject({ status: 400, reference: 'BOOKING_PAGE_INACTIVE' });
    expect(calendarAccess()).toBeUndefined();
    expect((await AgentSetupModel.findById(setupId).lean())?.calendarBookingPageId).toBeUndefined();
  });

  it('registered page gone in JSYNQ → 400 BOOKING_PAGE_UNKNOWN', async () => {
    await register('page-gone');
    jsynq.calendar.pages = jsynq.calendar.pages.filter((p) => p._id !== 'page-gone');
    await expect(service.patchSetup(ctx(), setupId, { form, calendar: { bookingPageId: 'page-gone' } })).rejects.toMatchObject({ status: 400, reference: 'BOOKING_PAGE_UNKNOWN' });
    expect(calendarAccess()).toBeUndefined();
  });

  it('setup without calendar leaves calendarAccess untouched: no JSYNQ call', async () => {
    await register('page-1');
    await service.patchSetup(ctx(), setupId, { form, calendar: { bookingPageId: 'page-1' } });
    const before = calendarAccess();
    const view = await service.patchSetup(ctx(), setupId, { form: { ...form, businessName: 'Loja Verde' } });
    expect(calendarAccess()).toEqual(before);
    expect(view.calendar).toEqual({ bookingPageId: 'page-1' });
  });

  it('a setup that never had scheduling and sends no calendar makes no calendarAccess call', async () => {
    await service.patchSetup(ctx(), setupId, { form: { ...form, businessName: 'Loja Verde' } });
    expect(Object.prototype.hasOwnProperty.call(jsynq.agents.get(jsynqAgentId) ?? {}, 'calendarAccess')).toBe(false);
  });
});
