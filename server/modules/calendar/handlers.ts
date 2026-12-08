import 'server-only';
import { AppError } from '../../lib/errors';
import { noContent, ok, route, type HttpContext } from '../../lib/http';
import { rateLimit } from '../../lib/rateLimit';
import { ctxOf, requireUser, requireWorkspace } from '../../middleware/auth';
import { entitlementGate } from '../billing/gate';
import { EventsService, type EventInput } from './events';
import { parseLocation } from './location';
import { PagesService, type PageInput } from './pages';

const guards = [requireUser, requireWorkspace, entitlementGate, rateLimit({ windowMs: 60_000, limit: 240, key: (ctx) => ctx.auth?.userId ?? ctx.ip })];

const ID_RE = /^[a-f0-9]{24}$/i;

const eventsOf = (http: HttpContext) => {
  const ctx = ctxOf(http);
  return new EventsService({ client: http.deps.user(ctx.token), userId: ctx.userId, workspaceId: ctx.workspaceId, deps: http.deps });
};

const strings = (v: unknown, field: string, max = 100): string[] | undefined => {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length > max || v.some((x) => typeof x !== 'string' || !x.trim() || x.length > 320)) throw new AppError(400, `${field} must be a list of strings`);
  return (v as string[]).map((x) => x.trim());
};

const parseBody = async (http: HttpContext, requireAll: boolean): Promise<EventInput> => {
  const b = ((await http.body()) ?? {}) as Record<string, unknown>;
  const text = (key: string, max: number): string | undefined => {
    const v = b[key];
    if (v === undefined) return undefined;
    if (typeof v !== 'string' || v.length > max) throw new AppError(400, `${key} is not valid`);
    return v;
  };
  const title = text('title', 200)?.trim();
  if (requireAll && !title) throw new AppError(400, 'title is required');
  if (title === '') throw new AppError(400, 'title is required');
  if (b.allDay !== undefined && typeof b.allDay !== 'boolean') throw new AppError(400, 'allDay must be a boolean');
  const memberIds = strings(b.memberIds, 'memberIds');
  if (memberIds?.some((id) => !ID_RE.test(id))) throw new AppError(400, 'memberIds must be user ids');
  return {
    title,
    start: text('start', 40),
    end: text('end', 40),
    allDay: b.allDay as boolean | undefined,
    description: text('description', 5000),
    location: b.location as EventInput['location'],
    guestEmails: strings(b.guestEmails, 'guestEmails', 50),
    memberIds,
  };
};

/** `GET /api/attende/calendar/events?from&to&memberIds`: the team's events of a range (at most 62 days). */
export const getEvents = route(guards, async (http) => {
  const memberIds = http.query.memberIds ? http.query.memberIds.split(',').filter(Boolean) : undefined;
  if (memberIds?.some((id) => !ID_RE.test(id))) throw new AppError(400, 'memberIds must be user ids');
  return ok({ events: await eventsOf(http).list({ from: http.query.from, to: http.query.to, memberIds }) });
});

/** `POST /api/attende/calendar/events`. */
export const postEvent = route(guards, async (http) => ok({ event: await eventsOf(http).create(await parseBody(http, true)) }, 201));

/** `PATCH /api/attende/calendar/events/:eventId`: creator only. */
export const patchEvent = route(guards, async (http) => {
  const id = http.params.eventId ?? '';
  if (!ID_RE.test(id)) throw new AppError(400, 'Invalid event id');
  return ok({ event: await eventsOf(http).update(id, await parseBody(http, false)) });
});

/** `DELETE /api/attende/calendar/events/:eventId`: creator only. */
export const deleteEvent = route(guards, async (http) => {
  const id = http.params.eventId ?? '';
  if (!ID_RE.test(id)) throw new AppError(400, 'Invalid event id');
  await eventsOf(http).remove(id);
  return noContent();
});

/** `GET /api/attende/calendar/members`. */
export const getMembers = route(guards, async (http) => ok({ members: await eventsOf(http).members() }));

const pagesOf = (http: HttpContext) => {
  const ctx = ctxOf(http);
  return new PagesService({ client: http.deps.user(ctx.token), userId: ctx.userId, workspaceId: ctx.workspaceId });
};

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_ADVANCE_UNITS = ['minutes', 'hours', 'days', 'months', 'years'];

const isZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const parseAvailability = (v: unknown): NonNullable<PageInput['availability']> => {
  const bad = () => new AppError(400, 'availability is not valid');
  if (!Array.isArray(v) || v.length > 7) throw bad();
  const days = new Set<number>();
  for (const d of v as Array<{ day?: unknown; windows?: unknown }>) {
    if (!d || !Number.isInteger(d.day) || (d.day as number) < 0 || (d.day as number) > 6 || days.has(d.day as number) || !Array.isArray(d.windows) || d.windows.length > 12) throw bad();
    days.add(d.day as number);
    for (const w of d.windows as Array<{ start?: unknown; end?: unknown }>) {
      if (!w || typeof w.start !== 'string' || typeof w.end !== 'string' || !HHMM.test(w.start) || !HHMM.test(w.end) || w.start === w.end) throw bad();
    }
  }
  return (v as Array<{ day: number; windows: { start: string; end: string }[] }>).map((d) => ({ day: d.day, windows: d.windows.map((w) => ({ start: w.start, end: w.end })) }));
};

const parsePageBody = async (http: HttpContext, requireAll: boolean): Promise<PageInput> => {
  const b = ((await http.body()) ?? {}) as Record<string, unknown>;
  const out: PageInput = {};
  const need = (key: string) => {
    if (requireAll && b[key] === undefined) throw new AppError(400, `${key} is required`);
    return b[key] !== undefined;
  };
  const int = (key: string, min: number, max: number) => {
    const v = b[key];
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new AppError(400, `${key} is not valid`);
    return v;
  };
  if (need('title')) {
    if (typeof b.title !== 'string' || !b.title.trim() || b.title.length > 200) throw new AppError(400, 'title is not valid');
    out.title = b.title.trim();
  }
  if (need('durationMinutes')) out.durationMinutes = int('durationMinutes', 5, 1440);
  if (need('timezone')) {
    if (typeof b.timezone !== 'string' || !b.timezone || !isZone(b.timezone)) throw new AppError(400, 'timezone is not valid');
    out.timezone = b.timezone;
  }
  if (need('availability')) out.availability = parseAvailability(b.availability);
  if (b.bufferMinutes !== undefined) out.bufferMinutes = int('bufferMinutes', 0, 1440);
  if (b.maxBookingsPerDay !== undefined && b.maxBookingsPerDay !== null) out.maxBookingsPerDay = int('maxBookingsPerDay', 1, 1000);
  else if (b.maxBookingsPerDay === null) out.maxBookingsPerDay = null;
  if (need('maxAdvance')) {
    const m = b.maxAdvance as { value?: unknown; unit?: unknown } | null;
    if (!m || typeof m.value !== 'number' || !(m.value >= 0) || typeof m.unit !== 'string' || !MAX_ADVANCE_UNITS.includes(m.unit)) throw new AppError(400, 'maxAdvance is not valid');
    out.maxAdvance = { value: m.value, unit: m.unit as NonNullable<PageInput['maxAdvance']>['unit'] };
  }
  if (need('location')) out.location = parseLocation(b.location);
  if (b.ownerId !== undefined) {
    if (typeof b.ownerId !== 'string' || !ID_RE.test(b.ownerId)) throw new AppError(400, 'ownerId must be a user id');
    out.ownerId = b.ownerId;
  }
  const memberIds = strings(b.memberIds, 'memberIds', 10);
  if (memberIds) {
    if (memberIds.some((id) => !ID_RE.test(id))) throw new AppError(400, 'memberIds must be user ids');
    out.memberIds = memberIds;
  }
  if (b.crm !== undefined) {
    const c = b.crm as { projectId?: unknown; boardId?: unknown; columnId?: unknown } | null;
    if (c === null) {
      if (requireAll) throw new AppError(400, 'crm is not valid');
      out.crm = null;
    } else {
      if (!c || [c.projectId, c.boardId, c.columnId].some((x) => typeof x !== 'string' || !x || x.length > 64)) throw new AppError(400, 'crm is not valid');
      out.crm = { projectId: c.projectId as string, boardId: c.boardId as string, columnId: c.columnId as string };
    }
  }
  if (b.isActive !== undefined) {
    if (typeof b.isActive !== 'boolean') throw new AppError(400, 'isActive must be a boolean');
    out.isActive = b.isActive;
  }
  return out;
};

const pageIdOf = (http: HttpContext) => {
  const id = http.params.pageId ?? '';
  if (!ID_RE.test(id)) throw new AppError(400, 'Invalid page id');
  return id;
};

/** `GET /api/attende/calendar/pages`: the booking pages the Attende created. */
export const getPages = route(guards, async (http) => ok({ pages: await pagesOf(http).list() }));

/** `POST /api/attende/calendar/pages`. */
export const postPage = route(guards, async (http) => ok({ page: await pagesOf(http).create(await parsePageBody(http, true)) }, 201));

/** `GET /api/attende/calendar/pages/:pageId`. */
export const getPage = route(guards, async (http) => ok({ page: await pagesOf(http).get(pageIdOf(http)) }));

/** `PATCH /api/attende/calendar/pages/:pageId`. */
export const patchPage = route(guards, async (http) => ok({ page: await pagesOf(http).update(pageIdOf(http), await parsePageBody(http, false)) }));

/** `DELETE /api/attende/calendar/pages/:pageId`. */
export const deletePage = route(guards, async (http) => {
  await pagesOf(http).remove(pageIdOf(http));
  return noContent();
});
