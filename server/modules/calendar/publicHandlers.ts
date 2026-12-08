import 'server-only';
import { AppError } from '../../lib/errors';
import { ok, route } from '../../lib/http';
import { rateLimit } from '../../lib/rateLimit';
import * as service from './publicBooking';

/** Visitors are anonymous: the only guard is the per-IP limit (JSYNQ allows 8 bookings a minute across all of the Attende). */
const readGuards = [rateLimit({ windowMs: 60_000, limit: 60, key: (ctx) => `read:${ctx.ip}` })];
const bookGuards = [rateLimit({ windowMs: 60_000, limit: 5, key: (ctx) => `book:${ctx.ip}` })];

const TOKEN_RE = /^[A-Za-z0-9_-]{1,64}$/;
const tokenOf = (params: Record<string, string>) => {
  const token = params.token ?? '';
  if (!TOKEN_RE.test(token)) throw new AppError(404, 'Booking page not found', 'PAGE_NOT_FOUND', { code: 'PAGE_NOT_FOUND' });
  return token;
};

/** `GET /api/attende/public/booking/:token`: what the page shows (no JSYNQ branding). */
export const getPublicPage = route(readGuards, async (http) => ok(await service.getPublicPage(http.deps, tokenOf(http.params))));

/** `GET /api/attende/public/booking/:token/slots?from&to&timeZone`. */
export const getPublicSlots = route(readGuards, async (http) => ok(await service.getPublicSlots(http.deps, tokenOf(http.params), http.query)));

const text = (b: Record<string, unknown>, key: string, max: number, required: boolean): string | undefined => {
  const v = b[key];
  if (v === undefined || v === null || v === '') {
    if (required) throw new AppError(400, `${key} is required`);
    return undefined;
  }
  if (typeof v !== 'string' || v.length > max) throw new AppError(400, `${key} is not valid`);
  return v.trim();
};

/** `POST /api/attende/public/booking/:token/book`. */
export const postPublicBook = route(bookGuards, async (http) => {
  const token = tokenOf(http.params);
  const b = ((await http.body()) ?? {}) as Record<string, unknown>;
  const startTime = text(b, 'startTime', 40, true)!;
  if (Number.isNaN(Date.parse(startTime))) throw new AppError(400, 'startTime is not valid');
  const visitorTimeZone = text(b, 'visitorTimeZone', 100, true)!;
  const name = text(b, 'name', 200, true)!;
  const email = text(b, 'email', 320, true)!;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'email is not valid');
  // Every page the Attende creates asks for a required WhatsApp field (pages.ts DEFAULT_PAGE_FIELDS).
  const phone = text(b, 'phone', 50, true)!;
  if (!phone) throw new AppError(400, 'phone is required');
  const website = typeof b.website === 'string' ? b.website : undefined;
  return ok(await service.book(http.deps, token, { startTime: new Date(startTime).toISOString(), visitorTimeZone, name, email, phone, website }), 201);
});
