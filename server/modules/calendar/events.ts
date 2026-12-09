import 'server-only';
import type { Deps } from '../../deps';
import { codedError } from '../../lib/errors';
import { errMessage, log } from '../../lib/logger';
import { serviceToken } from '../../lib/jsynq';
import type { JsynqMeeting, JsynqMeetingInput, JsynqMeetingPerson } from '../../lib/jsynq/calendarTypes';
import type { UserClient } from '../../lib/jsynq';
import { meetingLocationFromJsynq, meetingLocationToJsynq, parseLocation, type CalendarLocation } from './location';
import { BookingRecordModel, TeamSharingModel } from './models';
import { CALENDAR_ERROR_CODES, type AgendaEvent } from './types';

export const MAX_RANGE_DAYS = 62;
const DAY_MS = 86_400_000;
const SHARING_CONCURRENCY = 5;
/** JSYNQ's `GET /api/meetings` keeps only the first 50 `collaboratorIds`. */
export const MAX_COLLABORATORS = 50;
const SHARING_BACKOFF_MS = 10 * 60_000;
const backoff = new Map<string, number>();
export const clearSharingBackoff = () => backoff.clear();

export type Member = { id: string; name: string; email: string; image: string | null };

export type EventInput = {
  title?: string;
  start?: string;
  end?: string;
  allDay?: boolean;
  description?: string;
  location?: CalendarLocation | null;
  guestEmails?: string[];
  memberIds?: string[];
};

const personId = (p: JsynqMeetingPerson | null | undefined): string => (!p ? '' : typeof p === 'string' ? p : String(p._id ?? p.id ?? ''));

const validIso = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && !Number.isNaN(Date.parse(v));

export class EventsService {
  constructor(private readonly o: { client: UserClient; userId: string; workspaceId: string; deps: Deps }) {}

  async members(): Promise<Member[]> {
    const users = await this.o.client.listWorkspaceUsers(this.o.workspaceId);
    return users.map((u) => ({ id: u.id, name: u.name ?? '', email: u.email ?? '', image: u.image ?? null }));
  }

  /**
   * Opens each member's default calendar to the team (level `details`) once, and only when it is still `none`:
   * a member who chose `busy` keeps it. Each member is marked done in `TeamSharingModel`; a failure is logged and retried next time.
   */
  async ensureTeamSharing(members?: Member[]): Promise<void> {
    const { workspaceId } = this.o;
    const all = members ?? (await this.members());
    const done = new Set((await TeamSharingModel.find({ workspaceId }).select('userId').lean()).map((r) => r.userId));
    const now = Date.now();
    const todo = all.filter((m) => !done.has(m.id) && (backoff.get(`${workspaceId}:${m.id}`) ?? 0) <= now);
    let next = 0;
    const worker = async () => {
      for (let m = todo[next++]; m; m = todo[next++]) await this.share(m);
    };
    await Promise.all(Array.from({ length: Math.min(SHARING_CONCURRENCY, todo.length) }, worker));
  }

  private async share(m: Member): Promise<void> {
    const { workspaceId } = this.o;
    try {
      const client = this.o.deps.user(serviceToken({ userId: m.id }, workspaceId));
      const books = await client.listCalendarBooks();
      const book = books.find((b) => b.isDefault) ?? books[0];
      if (book?.defaultAccessLevel === 'none') await client.setCalendarBookDefaultLevel(book.id, 'details');
      // No calendar book at all: nothing to open, counts as done.
      await TeamSharingModel.updateOne({ workspaceId, userId: m.id }, { $setOnInsert: { bookId: book?.id ?? 'none', doneAt: new Date() } }, { upsert: true });
    } catch (error) {
      if (backoff.size >= 10_000) backoff.clear();
      backoff.set(`${workspaceId}:${m.id}`, Date.now() + SHARING_BACKOFF_MS);
      log.warn('calendar.sharing_failed', { workspaceId, userId: m.id, error: errMessage(error) });
    }
  }

  async list(q: { from?: string; to?: string; memberIds?: string[] }): Promise<AgendaEvent[]> {
    const { from, to } = q;
    if (!validIso(from) || !validIso(to) || Date.parse(to) < Date.parse(from) || Date.parse(to) - Date.parse(from) > MAX_RANGE_DAYS * DAY_MS) {
      throw codedError(400, CALENDAR_ERROR_CODES.RANGE_INVALID, `from and to must be ISO dates, to after from, at most ${MAX_RANGE_DAYS} days apart`);
    }
    const filter = q.memberIds?.length ? new Set(q.memberIds) : null;
    const meetingsOf = (wanted: string[]) => {
      if (wanted.length > MAX_COLLABORATORS) log.warn('calendar.members_capped', { workspaceId: this.o.workspaceId, requested: wanted.length, sent: MAX_COLLABORATORS });
      return this.o.client.listMeetings({ startDate: from, endDate: to, collaboratorIds: wanted.slice(0, MAX_COLLABORATORS) });
    };
    // The JSYNQ calls run side by side: with a member filter the meetings do not wait for the member list,
    // and the one-time team sharing never holds the meetings back (a member's very first load may show a
    // colleague as busy-only; the next load has the details).
    let members: Member[];
    let meetings: JsynqMeeting[];
    if (filter) {
      const membersAndSharing = this.members().then(async (all) => {
        await this.ensureTeamSharing(all);
        return all;
      });
      [members, meetings] = await Promise.all([membersAndSharing, meetingsOf([...filter])]);
    } else {
      members = await this.members();
      [, meetings] = await Promise.all([this.ensureTeamSharing(members), meetingsOf(members.map((m) => m.id))]);
    }
    // JSYNQ always adds the requester to collaboratorIds: with a member filter, drop meetings of anyone else.
    const ofFilter = (m: JsynqMeeting) => !filter || filter.has(personId(m.createdBy)) || (m.visibleFor ?? []).some((v) => filter.has(String(v)));
    return this.map(meetings.filter((m) => !m.canceled && ofFilter(m)), members);
  }

  async create(input: EventInput): Promise<AgendaEvent> {
    const body = this.toJsynq(input, true);
    const created = await this.o.client.createMeeting(body as JsynqMeetingInput);
    return (await this.map([created], await this.members()))[0]!;
  }

  async update(id: string, input: EventInput): Promise<AgendaEvent> {
    const existing = await this.editable(id);
    const patch = this.toJsynq(input, false);
    Object.assign(patch, this.editLocation(input.location, existing));
    const body: Partial<JsynqMeetingInput> = {
      title: existing.title ?? '',
      date: existing.date ?? existing.startTime,
      startTime: existing.startTime,
      endTime: existing.endTime,
      ...patch,
    };
    if (patch.startTime && !patch.date) body.date = patch.startTime;
    const updated = await this.o.client.updateMeeting(id, body);
    return (await this.map([updated], await this.members()))[0]!;
  }

  async remove(id: string): Promise<void> {
    await this.editable(id);
    await this.o.client.cancelMeeting(id);
  }

  private async editable(id: string): Promise<JsynqMeeting> {
    const m = await this.o.client.getMeeting(id);
    if (personId(m.createdBy) !== this.o.userId) throw codedError(403, CALENDAR_ERROR_CODES.EVENT_NOT_EDITABLE, 'Only the creator can change this event');
    return m;
  }

  /** JSYNQ's edit schema has no `createVideoRoom`: a room cannot be added on edit, and leaving it takes `room: null`. */
  private editLocation(input: EventInput['location'], existing: JsynqMeeting): Partial<JsynqMeetingInput> {
    if (input === undefined || input === null) return {};
    const loc = parseLocation(input);
    if (loc.kind === 'jsynq_video') {
      if (existing.room) return {};
      throw codedError(400, CALENDAR_ERROR_CODES.LOCATION_INVALID, 'A video room can only be chosen when creating the event');
    }
    return { location: loc.kind === 'link' ? loc.url : loc.address, room: null };
  }

  private toJsynq(input: EventInput, full: boolean): Partial<JsynqMeetingInput> {
    const out: Partial<JsynqMeetingInput> = {};
    if (full || input.title !== undefined) out.title = input.title;
    if (full || input.start !== undefined) {
      if (!validIso(input.start)) throw codedError(400, CALENDAR_ERROR_CODES.RANGE_INVALID, 'start must be an ISO date');
      out.startTime = new Date(input.start).toISOString();
      out.date = out.startTime;
    }
    if (input.allDay) out.endTime = 'All day';
    else if (full || input.end !== undefined) {
      if (!validIso(input.end)) throw codedError(400, CALENDAR_ERROR_CODES.RANGE_INVALID, 'end must be an ISO date');
      out.endTime = new Date(input.end).toISOString();
    }
    if (input.description !== undefined) out.description = input.description;
    if (full) {
      if (input.location) Object.assign(out, meetingLocationToJsynq(parseLocation(input.location)));
      else out.createVideoRoom = false;
    }
    if (input.guestEmails !== undefined) out.outsideInvitees = input.guestEmails;
    if (input.memberIds !== undefined) out.invitees = input.memberIds;
    return out;
  }

  private async map(meetings: JsynqMeeting[], members: Member[]): Promise<AgendaEvent[]> {
    const names = new Map(members.map((m) => [m.id, m.name]));
    const records = meetings.length
      ? await BookingRecordModel.find({ workspaceId: this.o.workspaceId, meetingId: { $in: meetings.map((m) => String(m._id)) } }).lean()
      : [];
    const byMeeting = new Map(records.map((r) => [r.meetingId, r]));
    const seen = new Set<string>();
    const rows = meetings.filter((m) => {
      if (!m.isRedacted) return true;
      const key = `${personId(m.createdBy) || (m.visibleFor?.[0] ?? '')}|${m.startTime}|${m.endTime}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return rows.map((m) => {
      const ownerId = personId(m.createdBy) || (m.visibleFor?.[0] ?? '');
      const allDay = m.endTime === 'All day';
      const redacted = !!m.isRedacted;
      const record = byMeeting.get(String(m._id));
      const populated = m.createdBy && typeof m.createdBy === 'object' ? m.createdBy.name : undefined;
      const guests = redacted
        ? []
        : [
            ...(m.invitees ?? []).map((p) => (typeof p === 'string' ? { name: names.get(p) } : { name: p.name, email: p.email })),
            ...(m.outsideInvitees ?? []).map((email) => ({ email })),
          ];
      const cardId = record?.cardId ?? personId(m.cardId as JsynqMeetingPerson | null | undefined) ?? undefined;
      return {
        id: String(m._id),
        title: redacted ? '' : m.title ?? '',
        start: m.startTime,
        end: allDay ? null : m.endTime ?? null,
        allDay,
        location: redacted ? null : meetingLocationFromJsynq(m),
        ownerId,
        ownerName: names.get(ownerId) || populated || undefined,
        memberIds: [...new Set([ownerId, ...(m.visibleFor ?? []).map((v) => String(v))].filter(Boolean))],
        guests,
        origin: record ? 'booking_page' : m.agentThreadId ? 'agent' : 'team',
        ...(cardId && !redacted ? { cardId } : {}),
        editable: ownerId === this.o.userId && !redacted,
        busyOnly: redacted,
      } satisfies AgendaEvent;
    });
  }
}
