import 'server-only';
import { AppError } from '../../lib/errors';
import { noContent, ok, route, type HttpContext } from '../../lib/http';
import { rateLimit } from '../../lib/rateLimit';
import { ctxOf, requireUser, requireWorkspace } from '../../middleware/auth';
import { entitlementGate } from '../billing/gate';
import { EventsService, type EventInput } from './events';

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
