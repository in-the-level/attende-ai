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
    for (const m of all) {
      if (done.has(m.id)) continue;
      try {
        const client = this.o.deps.user(serviceToken({ userId: m.id }, workspaceId));
        const books = await client.listCalendarBooks();
        const book = books.find((b) => b.isDefault) ?? books[0];
        if (!book) throw new Error('no calendar book');
        if (book.defaultAccessLevel === 'none') await client.setCalendarBookDefaultLevel(book.id, 'details');
        await TeamSharingModel.updateOne({ workspaceId, userId: m.id }, { $setOnInsert: { bookId: book.id, doneAt: new Date() } }, { upsert: true });
      } catch (error) {
        log.warn('calendar.sharing_failed', { workspaceId, userId: m.id, error: errMessage(error) });
      }
    }
  }

  async list(q: { from?: string; to?: string; memberIds?: string[] }): Promise<AgendaEvent[]> {
    const { from, to } = q;
    if (!validIso(from) || !validIso(to) || Date.parse(to) < Date.parse(from) || Date.parse(to) - Date.parse(from) > MAX_RANGE_DAYS * DAY_MS) {
      throw codedError(400, CALENDAR_ERROR_CODES.RANGE_INVALID, `from and to must be ISO dates, to after from, at most ${MAX_RANGE_DAYS} days apart`);
    }
    const members = await this.members();
    await this.ensureTeamSharing(members);
    const collaboratorIds = q.memberIds?.length ? q.memberIds : members.map((m) => m.id);
    const meetings = await this.o.client.listMeetings({ startDate: from, endDate: to, collaboratorIds });
    return this.map(meetings.filter((m) => !m.canceled), members);
  }

  async create(input: EventInput): Promise<AgendaEvent> {
    const body = this.toJsynq(input, true);
    const created = await this.o.client.createMeeting(body as JsynqMeetingInput);
    return (await this.map([created], await this.members()))[0]!;
  }

  async update(id: string, input: EventInput): Promise<AgendaEvent> {
    const existing = await this.editable(id);
    const patch = this.toJsynq(input, false);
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
    if (input.location !== undefined && input.location !== null) Object.assign(out, meetingLocationToJsynq(parseLocation(input.location)));
    else if (full) out.createVideoRoom = false;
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
    return meetings.map((m) => {
      const ownerId = personId(m.createdBy);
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
      const cardId = record?.cardId ?? m.cardId ?? undefined;
      return {
        id: String(m._id),
        title: redacted ? '' : m.title ?? '',
        start: m.startTime,
        end: allDay ? null : m.endTime ?? null,
        allDay,
        location: redacted ? null : meetingLocationFromJsynq(m),
        ownerId,
        ownerName: names.get(ownerId) || populated || undefined,
        guests,
        origin: record ? 'booking_page' : m.agentThreadId ? 'agent' : 'team',
        ...(cardId && !redacted ? { cardId } : {}),
        editable: ownerId === this.o.userId && !redacted,
        busyOnly: redacted,
      } satisfies AgendaEvent;
    });
  }
}
