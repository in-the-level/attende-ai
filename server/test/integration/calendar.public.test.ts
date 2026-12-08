import request from 'supertest';
import { resetEnvCache } from '../../config/env';
import { SubscriptionModel } from '../../modules/billing/models';
import { clearPublicCaches } from '../../modules/calendar/publicBooking';
import { BookingPageRegistryModel, BookingRecordModel } from '../../modules/calendar/models';
import { createApp } from '../helpers/app';
import { testDeps } from '../helpers/deps';
import { FakeJsynq } from '../helpers/fakeJsynq';
import { clearMongo, startMongo, stopMongo } from '../helpers/mongo';

describe('public booking API', () => {
  let jsynq: FakeJsynq;
  const app = createApp(testDeps(), null);
  const me = 'a'.repeat(24);
  const TOKEN = 'pubtoken01';
  const SLOT = '2030-01-07T13:00:00.000Z';
  let workspaceId: string;
  let ipSeq = 0;
  let ip: string;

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
    clearPublicCaches();
    ipSeq += 1;
    ip = `10.9.${Math.floor(ipSeq / 250)}.${ipSeq % 250}`;
    jsynq.addUser('me@x.com', { id: me });
    workspaceId = jsynq.addWorkspace(me);
    Object.assign(jsynq.workspaces.get(workspaceId)!, { name: 'ws-name', companyName: 'Acme Dental', logo: 'https://cdn.test/acme.png' });
    await SubscriptionModel.collection.insertOne({ workspaceId, userId: me });
    jsynq.calendar.pages.push({
      _id: 'p'.repeat(24),
      token: TOKEN,
      workspaceId,
      owner: me,
      isActive: true,
      title: 'Intro call',
      durationMinutes: 30,
      timezone: 'America/Sao_Paulo',
      locationType: 'in-person',
      locationAddress: 'https://meet.acme.test/room',
      fields: [
        { _id: 'f-name', type: 'short-text', label: 'Name', order: 0, role: 'name' },
        { _id: 'f-email', type: 'email', label: 'Email', order: 1, role: 'email' },
        { _id: 'f-phone', type: 'phone', label: 'Phone', order: 2 },
      ],
    });
    jsynq.calendar.slots.set(TOKEN, [SLOT, '2030-01-07T14:00:00.000Z']);
    await BookingPageRegistryModel.create({ token: TOKEN, bookingPageId: 'p'.repeat(24), workspaceId, createdBy: me });
  });

  const get = (path: string) => request(app).get(`/api/attende/public/booking/${path}`).set('x-forwarded-for', ip);
  const book = (body: Record<string, unknown> = {}, token = TOKEN) =>
    request(app)
      .post(`/api/attende/public/booking/${token}/book`)
      .set('x-forwarded-for', ip)
      .send({ startTime: SLOT, visitorTimeZone: 'Europe/Lisbon', name: 'Vera', email: 'vera@x.com', phone: '+351900000000', ...body });

  it('unregistered token → 404', async () => {
    jsynq.calendar.pages.push({ _id: 'q'.repeat(24), token: 'other', workspaceId, owner: me, isActive: true, title: 'Not ours', durationMinutes: 30, timezone: 'UTC', locationType: 'jsynq-video' });
    const res = await get('other');
    expect(res.status).toBe(404);
    expect(res.body.details.code).toBe('PAGE_NOT_FOUND');
    expect((await get('other/slots')).status).toBe(404);
    expect((await book({}, 'other')).status).toBe(404);
    expect(jsynq.calendar.bookBodies).toHaveLength(0);
    expect(jsynq.calendar.publicAuth).toHaveLength(0);
  });

  it('page shows company name and logo, not JSYNQ', async () => {
    const res = await get(TOKEN);
    expect(res.status).toBe(200);
    expect(res.body.data.page).toEqual({
      title: 'Intro call',
      durationMinutes: 30,
      timezone: 'America/Sao_Paulo',
      location: { kind: 'link', url: 'https://meet.acme.test/room' },
      company: { name: 'Acme Dental', logoUrl: 'https://cdn.test/acme.png' },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/jsynq/i);
  });

  it('falls back to the page title and avatar without a company', async () => {
    Object.assign(jsynq.workspaces.get(workspaceId)!, { companyName: undefined, name: undefined, logoUrl: undefined, logo: undefined });
    jsynq.calendar.pages[0]!.avatarUrl = 'https://cdn.test/avatar.png';
    const res = await get(TOKEN);
    expect(res.body.data.page.company).toEqual({ name: 'Intro call', logoUrl: 'https://cdn.test/avatar.png' });
  });

  it('forwards slots', async () => {
    const res = await get(`${TOKEN}/slots?from=2030-01-01T00:00:00Z&to=2030-02-01T00:00:00Z&timeZone=Europe/Lisbon`);
    expect(res.status).toBe(200);
    expect(res.body.data.slots.map((s: { start: string }) => s.start)).toEqual([SLOT, '2030-01-07T14:00:00.000Z']);
    expect(res.body.data.timezone).toBe('America/Sao_Paulo');
    expect(res.body.data.unavailable).toBeNull();
    expect(jsynq.calendar.publicAuth.every((a) => a === undefined)).toBe(true);
    // JSYNQ's slots route ignores timeZone (slots are UTC instants): only the range is forwarded.
    expect(jsynq.calendar.slotQueries).toEqual([{ from: '2030-01-01T00:00:00Z', to: '2030-02-01T00:00:00Z' }]);
  });

  it('book passes visitorTimeZone and writes a booking record', async () => {
    const res = await book();
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ startTime: SLOT, endTime: '2030-01-07T13:30:00.000Z' });
    expect(jsynq.calendar.bookBodies[0]).toMatchObject({
      startTime: SLOT,
      visitorTimeZone: 'Europe/Lisbon',
      answers: [
        { fieldId: 'f-name', value: 'Vera' },
        { fieldId: 'f-email', value: 'vera@x.com' },
        { fieldId: 'f-phone', value: '+351900000000' },
      ],
    });
    const rec = await BookingRecordModel.findOne({ meetingId: jsynq.calendar.bookings[0]!.meeting }).lean();
    expect(rec).toMatchObject({ bookingPageId: 'p'.repeat(24), workspaceId });
  });

  it('rejects a body without name, email, WhatsApp or a real start', async () => {
    expect((await book({ email: 'nope' })).status).toBe(400);
    expect((await book({ startTime: 'x' })).status).toBe(400);
    expect((await book({ visitorTimeZone: '' })).status).toBe(400);
    expect((await book({ phone: '' })).status).toBe(400);
    expect((await book({ phone: undefined })).status).toBe(400);
    expect(jsynq.calendar.bookBodies).toHaveLength(0);
  });

  it('honeypot answers success without calling JSYNQ', async () => {
    const res = await book({ website: 'http://spam.test' });
    expect(res.status).toBe(201);
    expect(jsynq.calendar.bookBodies).toHaveLength(0);
    expect(await BookingRecordModel.countDocuments()).toBe(0);
  });

  it('maps a taken slot to SLOT_TAKEN', async () => {
    expect((await book()).status).toBe(201);
    const res = await book({ email: 'other@x.com' });
    expect(res.status).toBe(409);
    expect(res.body.details.code).toBe('SLOT_TAKEN');
    expect(await BookingRecordModel.countDocuments()).toBe(1);
  });

  it('JSYNQ 429 → BOOKING_BUSY', async () => {
    jsynq.failures[`POST /api/public/booking-pages/${TOKEN}/book`] = 429;
    const res = await book();
    expect(res.status).toBe(429);
    expect(res.body.details.code).toBe('BOOKING_BUSY');
  });

  it('public reads do not retry a JSYNQ 429', async () => {
    jsynq.failures[`GET /api/public/booking-pages/${TOKEN}`] = 429;
    const page = await get(TOKEN);
    expect(page.status).toBe(429);
    expect(page.body.details.code).toBe('BOOKING_BUSY');
    jsynq.failures[`GET /api/public/booking-pages/${TOKEN}/slots`] = 429;
    const slots = await get(`${TOKEN}/slots`);
    expect(slots.status).toBe(429);
    expect(slots.body.details.code).toBe('BOOKING_BUSY');
  });

  it('sixth booking from same IP in a minute → 429', async () => {
    for (let i = 0; i < 5; i += 1) expect((await book({ startTime: `2030-01-0${i + 1}T10:00:00.000Z` })).status).toBe(201);
    const res = await book({ startTime: '2030-01-09T10:00:00.000Z' });
    expect(res.status).toBe(429);
    expect(res.body.details?.code).not.toBe('BOOKING_BUSY');
    ip = `${ip}.other`;
    expect((await book({ startTime: '2030-01-10T10:00:00.000Z' })).status).toBe(201);
  });

  it('a 400 about a form field is not SLOT_TAKEN and says nothing about JSYNQ', async () => {
    jsynq.failures[`POST /api/public/booking-pages/${TOKEN}/book`] = 400;
    const res = await book();
    expect(res.status).toBe(400);
    expect(res.body.details.code).toBe('BOOKING_REJECTED');
    expect(JSON.stringify(res.body)).not.toMatch(/jsynq|injected/i);
  });

  it('a JSYNQ 500 on book is neutral', async () => {
    jsynq.failures[`POST /api/public/booking-pages/${TOKEN}/book`] = 500;
    const res = await book();
    expect(res.status).toBe(502);
    expect(res.body.details.code).toBe('BOOKING_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toMatch(/jsynq/i);
  });

  it('the second booking reuses the cached page fields', async () => {
    await book({ startTime: '2030-01-02T10:00:00.000Z' });
    await book({ startTime: '2030-01-03T10:00:00.000Z' });
    expect(jsynq.calls.filter((c) => c === `GET /api/public/booking-pages/${TOKEN}`)).toHaveLength(1);
  });
});
