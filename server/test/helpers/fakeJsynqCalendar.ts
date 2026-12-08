import { randomBytes } from 'crypto';
import express from 'express';

const oid = () => randomBytes(12).toString('hex');

export type FakeMeeting = Record<string, unknown> & { _id: string; workspaceId: string; createdBy: string; startTime: string; endTime: string };
export type FakeBook = { id: string; workspaceId: string; owner: string; name: string | null; color: string; isDefault: boolean; defaultAccessLevel: 'none' | 'busy' | 'details' };
export type FakeBookingPage = Record<string, unknown> & { _id: string; token: string; workspaceId: string; owner: string; isActive: boolean };
export type FakeBooking = { _id: string; bookingPage: string; meeting: string; card: null; startTime: string; endTime: string; visitorTimeZone: string; visitorEmail: string; visitorName: string; status: 'confirmed' };

type FakeField = { _id: string; type: string; label: string; required?: boolean; order: number; isDefault?: boolean; role?: string };

/**
 * JSYNQ's `CreateBookingPageService`: no `fields` = `defaultBookingFormFields()` (full name + e-mail, no phone);
 * sent fields get ids and the roles `seededFieldRoles` gives them (`role` is never accepted from the client).
 */
function seedFields(sent: unknown): FakeField[] {
  if (!Array.isArray(sent)) {
    return [
      { _id: oid(), type: 'short-text', label: 'Full name', required: true, order: 0, isDefault: true, role: 'name' },
      { _id: oid(), type: 'email', label: 'Email address', required: true, order: 1, isDefault: true, role: 'email' },
    ];
  }
  const fields = (sent as Array<Record<string, unknown>>).map(({ role: _r, ...f }) => ({ ...f, _id: String(f._id ?? oid()) }) as FakeField);
  const defaults = fields.filter((f) => f.isDefault).sort((a, b) => a.order - b.order);
  const email = defaults.find((f) => f.type === 'email');
  if (email) email.role = 'email';
  const names = defaults.filter((f) => f.type !== 'email').slice(0, 2);
  if (names.length === 1) names[0]!.role = 'name';
  if (names.length === 2) {
    names[0]!.role = 'firstName';
    names[1]!.role = 'lastName';
  }
  return fields;
}

const err = (res: express.Response, code: number, message: string) => res.status(code).json({ error: true, code, message });

/**
 * The Agenda part of the fake JSYNQ, as these routes are on `origin/staging`: `/api/meetings` (paged list, create, get,
 * edit, cancel), the caller's calendar books and their default sharing level, `/api/booking-pages`, and the public
 * `/api/public/booking-pages/:token` routes (no credential). A booking creates a meeting.
 */
export class FakeCalendar {
  meetings: FakeMeeting[] = [];
  books: FakeBook[] = [];
  pages: FakeBookingPage[] = [];
  bookings: FakeBooking[] = [];
  /** Slots `GET /:token/slots` offers (ISO starts), per token; empty = the page has none. */
  slots = new Map<string, string[]>();
  /** Authorization header of every public call, in order (`undefined` = none sent). */
  publicAuth: Array<string | undefined> = [];
  /** Every `book` body, as received. */
  bookBodies: Array<Record<string, unknown>> = [];
  /** Every public `GET /:token/slots` query, as received. */
  slotQueries: Array<Record<string, unknown>> = [];
  /** Every `GET /api/meetings` query, as received. */
  meetingQueries: Array<Record<string, unknown>> = [];
  /** Every `PUT /api/meetings/:id` body, as received. */
  meetingPuts: Array<Record<string, unknown>> = [];

  reset() {
    this.meetings = [];
    this.books = [];
    this.pages = [];
    this.bookings = [];
    this.slots.clear();
    this.publicAuth = [];
    this.bookBodies = [];
    this.slotQueries = [];
    this.meetingQueries = [];
    this.meetingPuts = [];
  }

  /** `/api/public/booking-pages/*`: before the authenticated router, no credential needed. */
  installPublic(app: express.Express) {
    const live = (token: string) => this.pages.find((p) => p.token === token && p.isActive);
    app.use('/api/public/booking-pages', (req, _res, next) => {
      this.publicAuth.push(req.headers.authorization);
      next();
    });
    app.get('/api/public/booking-pages/:token', (req, res) => {
      const p = live(String(req.params.token));
      if (!p) return err(res, 404, 'Booking page not found');
      const { workspaceId: _w, owner: _o, availability: _a, ...pub } = p;
      return res.json({ success: true, data: pub });
    });
    app.get('/api/public/booking-pages/:token/slots', (req, res) => {
      const p = live(String(req.params.token));
      if (!p) return err(res, 404, 'Booking page not found');
      this.slotQueries.push({ ...req.query });
      const from = req.query.from ? Date.parse(String(req.query.from)) : -Infinity;
      const to = req.query.to ? Date.parse(String(req.query.to)) : Infinity;
      const taken = new Set(this.meetings.map((m) => m.startTime));
      const slots = (this.slots.get(p.token) ?? []).filter((s) => Date.parse(s) >= from && Date.parse(s) <= to && !taken.has(s));
      return res.json({ success: true, data: { slots: slots.map((s) => ({ start: s, end: new Date(Date.parse(s) + Number(p.durationMinutes ?? 30) * 60_000).toISOString() })), timezone: p.timezone ?? 'UTC', unavailable: null } });
    });
    app.post('/api/public/booking-pages/:token/book', (req, res) => {
      const p = live(String(req.params.token));
      if (!p) return err(res, 404, 'Booking page not found');
      const b = (req.body ?? {}) as Record<string, unknown>;
      this.bookBodies.push(b);
      if (typeof b.startTime !== 'string' || Number.isNaN(Date.parse(b.startTime)) || typeof b.visitorTimeZone !== 'string' || !Array.isArray(b.answers)) return err(res, 400, 'Invalid body');
      const start = new Date(b.startTime).toISOString();
      if (this.meetings.some((m) => m.createdBy === p.owner && m.startTime === start)) return err(res, 409, 'This time is no longer available');
      const end = new Date(Date.parse(start) + Number(p.durationMinutes ?? 30) * 60_000).toISOString();
      const answers = b.answers as Array<{ fieldId: string; value: unknown }>;
      const fields = (p.fields as FakeField[] | undefined) ?? [];
      const answerOf = (role: string) => {
        const field = fields.find((f) => f.role === role);
        return String(answers.find((a) => (field ? a.fieldId === field._id : String(a.fieldId).includes(role)))?.value ?? '');
      };
      const email = answerOf('email');
      const name = answerOf('name');
      const meeting: FakeMeeting = { _id: oid(), workspaceId: p.workspaceId, createdBy: p.owner, title: String(b.title ?? p.title ?? 'Booking'), startTime: start, endTime: end, outsideInvitees: email ? [email] : [], invitees: [] };
      this.meetings.push(meeting);
      const booking: FakeBooking = { _id: oid(), bookingPage: p._id, meeting: meeting._id, card: null, startTime: start, endTime: end, visitorTimeZone: b.visitorTimeZone, visitorEmail: email, visitorName: name, status: 'confirmed' };
      this.bookings.push(booking);
      return res.status(201).json({ success: true, data: booking });
    });
  }

  install(r: express.Router, scoped: express.RequestHandler) {
    const ws = (res: express.Response) => String(res.locals.ws);
    const me = (res: express.Response) => String((res.locals.user as { id: string }).id);
    const view = (m: FakeMeeting) => {
      const { workspaceId: _w, ...rest } = m;
      return rest;
    };

    // --- meetings ---------------------------------------------------------------------------
    r.get('/meetings/calendar-books', scoped, (_req, res) => {
      let mine = this.books.filter((b) => b.workspaceId === ws(res) && b.owner === me(res));
      if (!mine.length) {
        const created: FakeBook = { id: oid(), workspaceId: ws(res), owner: me(res), name: null, color: '#3b82f6', isDefault: true, defaultAccessLevel: 'none' };
        this.books.push(created);
        mine = [created];
      }
      return res.json(mine.map(({ workspaceId: _w, owner: _o, ...b }) => b));
    });
    r.patch('/meetings/calendar-books/:bookId', scoped, (req, res) => {
      const b = this.books.find((x) => x.id === req.params.bookId && x.workspaceId === ws(res) && x.owner === me(res));
      if (!b) return err(res, 404, 'Calendar not found');
      const level = (req.body ?? {}).defaultAccessLevel;
      if (!['none', 'busy', 'details'].includes(level)) return err(res, 400, 'Invalid defaultAccessLevel');
      b.defaultAccessLevel = level;
      const { workspaceId: _w, owner: _o, ...out } = b;
      return res.json(out);
    });
    r.get('/meetings', scoped, (req, res) => {
      this.meetingQueries.push({ ...req.query });
      const start = Date.parse(String(req.query.startDate ?? '')) || -Infinity;
      const end = Date.parse(String(req.query.endDate ?? '')) || Infinity;
      const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
      const page = Math.max(Number(req.query.page) || 1, 1);
      const collab = String(req.query.collaboratorIds ?? '').split(',').filter(Boolean);
      const who = new Set([me(res), ...collab]);
      const all = this.meetings
        .filter((m) => m.workspaceId === ws(res) && (who.has(m.createdBy) || ((m.visibleFor as string[] | undefined) ?? []).some((v) => who.has(v))) && Date.parse(m.startTime) >= start && Date.parse(m.startTime) <= end)
        .sort((a, b) => a.startTime.localeCompare(b.startTime) || a._id.localeCompare(b._id));
      const rows = all.slice((page - 1) * limit, page * limit).map(view);
      return res.json({ meetings: rows, pagination: { page, limit, total: all.length, totalPages: Math.max(Math.ceil(all.length / limit), 1) }, status: true });
    });
    r.post('/meetings', scoped, (req, res) => {
      const b = (req.body ?? {}) as Record<string, unknown>;
      if (typeof b.title !== 'string' || !b.title || !b.date || !b.startTime) return err(res, 400, '"title" is required');
      const m: FakeMeeting = { ...b, _id: oid(), workspaceId: ws(res), createdBy: me(res), startTime: new Date(String(b.startTime)).toISOString(), endTime: b.endTime === 'All day' ? 'All day' : new Date(String(b.endTime ?? b.startTime)).toISOString() };
      if (b.createVideoRoom !== false && !b.location) m.room = oid();
      this.meetings.push(m);
      return res.status(201).json({ scheduledMeeting: view(m), status: true });
    });
    const mine = (req: express.Request, res: express.Response) => this.meetings.find((m) => m._id === req.params.meetingId && m.workspaceId === ws(res));
    r.get('/meetings/:meetingId', scoped, (req, res) => {
      const m = mine(req, res);
      return m ? res.json({ meeting: view(m), status: true }) : err(res, 404, 'Meeting not found');
    });
    r.put('/meetings/:meetingId', scoped, (req, res) => {
      const m = mine(req, res);
      if (!m) return err(res, 404, 'Meeting not found');
      if (m.createdBy !== me(res)) return err(res, 403, 'Only the creator can edit this meeting');
      this.meetingPuts.push({ ...(req.body ?? {}) });
      Object.assign(m, req.body);
      return res.json({ meeting: view(m), status: true });
    });
    r.delete('/meetings/:meetingId', scoped, (req, res) => {
      const m = mine(req, res);
      if (!m) return err(res, 404, 'Meeting not found');
      if (m.createdBy !== me(res)) return err(res, 403, 'Only the creator can cancel this meeting');
      this.meetings = this.meetings.filter((x) => x !== m);
      return res.json({ message: 'Meeting cancelled', status: true });
    });

    // --- booking pages ----------------------------------------------------------------------
    const page = (req: express.Request, res: express.Response) => this.pages.find((p) => p._id === req.params.id && p.workspaceId === ws(res));
    const pageView = (p: FakeBookingPage) => {
      const { workspaceId: _w, ...rest } = p;
      return rest;
    };
    r.get('/booking-pages', scoped, (_req, res) => res.json({ success: true, data: this.pages.filter((p) => p.workspaceId === ws(res)).map(pageView) }));
    r.post('/booking-pages', scoped, (req, res) => {
      const b = (req.body ?? {}) as Record<string, unknown>;
      if (typeof b.title !== 'string' || !b.title) return err(res, 400, 'Required');
      if (b.locationType === 'in-person' && !String(b.locationAddress ?? '').trim()) return err(res, 400, 'locationAddress is required when locationType is "in-person"');
      const p: FakeBookingPage = { isActive: true, ...b, fields: seedFields(b.fields), _id: oid(), token: randomBytes(5).toString('hex'), workspaceId: ws(res), owner: me(res) };
      this.pages.push(p);
      return res.status(201).json({ success: true, data: pageView(p) });
    });
    r.get('/booking-pages/:id', scoped, (req, res) => {
      const p = page(req, res);
      return p ? res.json({ success: true, data: pageView(p) }) : err(res, 404, 'Booking page not found');
    });
    r.put('/booking-pages/:id', scoped, (req, res) => {
      const p = page(req, res);
      if (!p) return err(res, 404, 'Booking page not found');
      Object.assign(p, req.body);
      return res.json({ success: true, data: pageView(p) });
    });
    r.delete('/booking-pages/:id', scoped, (req, res) => {
      const p = page(req, res);
      if (!p) return err(res, 404, 'Booking page not found');
      this.pages = this.pages.filter((x) => x !== p);
      return res.json({ success: true });
    });
  }
}
