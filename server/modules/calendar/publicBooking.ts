import 'server-only';
import type { Deps } from '../../deps';
import { codedError } from '../../lib/errors';
import { JsynqError, type JsynqBookInput, type JsynqBookingFormField, type JsynqPublicBookingPage } from '../../lib/jsynq';
import { log } from '../../lib/logger';
import { workspaceClient } from '../billing/enforcement';
import { pageLocationFromJsynq, type CalendarLocation } from './location';
import { BookingPageRegistryModel, BookingRecordModel, type IBookingPageRegistry } from './models';
import { CALENDAR_ERROR_CODES } from './types';

type PublicDeps = Pick<Deps, 'publicBooking' | 'user' | 'now'>;

export type PublicPage = {
  title: string;
  durationMinutes: number;
  timezone: string;
  location: CalendarLocation;
  company: { name: string; logoUrl: string | null };
};

export type PublicBookInput = { startTime: string; visitorTimeZone: string; name: string; email: string; phone?: string; website?: string };

const PAGE_TTL_MS = 60_000;
const pageCache = new Map<string, { at: number; page: JsynqPublicBookingPage }>();
/** Tests: forget what was cached. */
export function clearPublicCaches() {
  companyCache.clear();
  pageCache.clear();
}

const COMPANY_TTL_MS = 5 * 60_000;
const companyCache = new Map<string, { at: number; company: { name: string; logoUrl: string | null } | null }>();

/**
 * JSYNQ's answer to the visitor's call, in the Attende's terms. A 429 (its public limiter, 8 bookings a minute
 * across all of the Attende) is a busy signal the page can show, not "JSYNQ is down".
 */
export function mapPublicError(error: unknown): unknown {
  if (error instanceof JsynqError) {
    if (error.status === 429)
      return codedError(429, CALENDAR_ERROR_CODES.BOOKING_BUSY, 'Too many bookings right now, try again in a minute');
    if (error.status === 404) return codedError(404, CALENDAR_ERROR_CODES.PAGE_NOT_FOUND, 'Booking page not found');
  }
  if (error instanceof JsynqError) {
    // Never the platform's own wording or codes: visitors must not see "JSYNQ".
    if (error.status === 400 || error.status === 422)
      return codedError(400, CALENDAR_ERROR_CODES.BOOKING_REJECTED, 'The booking could not be completed, check your details and try again');
    return codedError(502, CALENDAR_ERROR_CODES.BOOKING_UNAVAILABLE, 'Booking is temporarily unavailable, try again');
  }
  return error;
}

async function viaPublic<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw mapPublicError(error);
  }
}

const notFound = () => codedError(404, CALENDAR_ERROR_CODES.PAGE_NOT_FOUND, 'Booking page not found');

/** The registry row of a token the Attende registered; anything else is a 404. */
export async function registeredPage(token: string): Promise<IBookingPageRegistry> {
  const row = await BookingPageRegistryModel.findOne({ token }).lean<IBookingPageRegistry>();
  if (!row) throw notFound();
  return row;
}

async function companyOf(deps: PublicDeps, workspaceId: string): Promise<{ name: string; logoUrl: string | null } | null> {
  const hit = companyCache.get(workspaceId);
  const now = deps.now().getTime();
  if (hit && now - hit.at < COMPANY_TTL_MS) return hit.company;
  let company: { name: string; logoUrl: string | null } | null = null;
  try {
    const client = await workspaceClient(deps, workspaceId);
    const ws = client ? await client.getWorkspace(workspaceId) : null;
    const name = (ws?.companyName ?? ws?.name ?? '').trim();
    if (ws && name) company = { name, logoUrl: ws.logo || ws.logoUrl || null };
  } catch (error) {
    // The page still works with its own title; do not cache a failure.
    log.warn('calendar.public.company_failed', { workspaceId, error: error instanceof Error ? error.message : String(error) });
    return null;
  }
  companyCache.set(workspaceId, { at: now, company });
  return company;
}

export async function getPublicPage(deps: PublicDeps, token: string): Promise<{ page: PublicPage }> {
  const reg = await registeredPage(token);
  const page = await viaPublic(() => deps.publicBooking.getPage(token));
  const found = await companyOf(deps, reg.workspaceId);
  const company = found ? { name: found.name, logoUrl: found.logoUrl ?? (page.avatarUrl || null) } : { name: page.title, logoUrl: page.avatarUrl || null };
  return {
    page: {
      title: page.title,
      durationMinutes: page.durationMinutes,
      timezone: page.timezone,
      location: pageLocationFromJsynq(page),
      company,
    },
  };
}

export async function getPublicSlots(deps: PublicDeps, token: string, query: Record<string, string>) {
  await registeredPage(token);
  const forwarded: Record<string, string> = {};
  // JSYNQ's slots route reads only the range (slots are UTC instants); the visitor's zone is applied on the page.
  for (const key of ['from', 'to']) if (query[key]) forwarded[key] = query[key]!;
  const { slots, timezone, unavailable } = await viaPublic(() => deps.publicBooking.getSlots(token, forwarded));
  return { slots, timezone, unavailable };
}

const hasRole = (f: JsynqBookingFormField, role: string) => f.role === role;

/** Field ids of the visitor's name, e-mail and phone: by role first, then by type. */
export function answersFor(fields: JsynqBookingFormField[], input: PublicBookInput): JsynqBookInput['answers'] {
  const id = (f?: JsynqBookingFormField) => (f?._id ? String(f._id) : null);
  const answers: JsynqBookInput['answers'] = [];
  const put = (fieldId: string | null, value: string | undefined) => {
    if (fieldId && value && !answers.some((a) => a.fieldId === fieldId)) answers.push({ fieldId, value });
  };
  const first = fields.find((f) => hasRole(f, 'firstName'));
  const last = fields.find((f) => hasRole(f, 'lastName'));
  if (first && last) {
    const [given = '', ...rest] = input.name.split(/\s+/);
    put(id(first), given);
    put(id(last), rest.join(' ') || given);
  } else {
    put(id(fields.find((f) => hasRole(f, 'name')) ?? fields.find((f) => f.type === 'short-text')), input.name);
  }
  put(id(fields.find((f) => hasRole(f, 'email')) ?? fields.find((f) => f.type === 'email')), input.email);
  put(id(fields.find((f) => hasRole(f, 'phone')) ?? fields.find((f) => f.type === 'phone')), input.phone);
  return answers;
}

const idOf = (v: string | { _id: string } | null | undefined): string | null => (v ? (typeof v === 'string' ? v : String(v._id)) : null);

const slotMessage = /no longer available/i;

export async function book(deps: PublicDeps, token: string, input: PublicBookInput): Promise<{ startTime: string; endTime: string }> {
  const reg = await registeredPage(token);
  // Honeypot: JSYNQ answers a filled hidden field with a fake success and no booking; so do we, without the call.
  if (input.website?.trim()) return { startTime: input.startTime, endTime: input.startTime };
  const now = deps.now().getTime();
  let cached = pageCache.get(token);
  if (!cached || now - cached.at >= PAGE_TTL_MS) {
    cached = { at: now, page: await viaPublic(() => deps.publicBooking.getPage(token)) };
    if (pageCache.size >= 1000) pageCache.clear();
    pageCache.set(token, cached);
  }
  const page = cached.page;
  let booking;
  try {
    booking = await deps.publicBooking.book(token, {
      startTime: input.startTime,
      visitorTimeZone: input.visitorTimeZone,
      answers: answersFor(page.fields ?? [], input),
    });
  } catch (error) {
    if (error instanceof JsynqError && (error.status === 409 || (error.status === 400 && slotMessage.test(error.message))))
      throw codedError(409, CALENDAR_ERROR_CODES.SLOT_TAKEN, 'This time was just taken, choose another');
    throw mapPublicError(error);
  }
  const meetingId = idOf(booking.meeting);
  if (meetingId) {
    // The booking exists in JSYNQ already: a failed note here must not turn it into an error for the visitor.
    await BookingRecordModel.updateOne(
      { meetingId },
      { $setOnInsert: { bookingPageId: reg.bookingPageId, workspaceId: reg.workspaceId, cardId: idOf(booking.card), at: deps.now() } },
      { upsert: true }
    ).catch((error) => log.error('calendar.public.record_failed', { meetingId, error: error instanceof Error ? error.message : String(error) }));
  }
  return { startTime: booking.startTime, endTime: booking.endTime };
}
