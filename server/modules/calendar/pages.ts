import 'server-only';
import { env } from '../../config/env';
import { codedError } from '../../lib/errors';
import { errMessage, log } from '../../lib/logger';
import { JsynqError, type UserClient } from '../../lib/jsynq';
import type { JsynqBookingPage } from '../../lib/jsynq/calendarTypes';
import { pageLocationFromJsynq, pageLocationToJsynq, type CalendarLocation } from './location';
import { BookingPageRegistryModel } from './models';
import { CALENDAR_ERROR_CODES, type AgendaBookingPage } from './types';

export type PageCrm = { projectId: string; boardId: string; columnId: string };

export type PageInput = {
  title?: string;
  durationMinutes?: number;
  timezone?: string;
  availability?: AgendaBookingPage['availability'];
  bufferMinutes?: number;
  maxBookingsPerDay?: number | null;
  maxAdvance?: JsynqBookingPage['maxAdvance'];
  location?: CalendarLocation;
  ownerId?: string;
  memberIds?: string[];
  /** `null` (update only) turns the CRM hand-off off. */
  crm?: PageCrm | null;
  isActive?: boolean;
};

export const publicUrlOf = (token: string) => `${env().FRONTEND_URL.replace(/\/+$/, '')}/agendar/${token}`;

export const pageFromJsynq = (p: JsynqBookingPage, registry: { token: string }): AgendaBookingPage => {
  const crm = p.crmIntegration;
  return {
    id: String(p._id ?? ''),
    token: registry.token,
    title: p.title,
    durationMinutes: p.durationMinutes,
    timezone: p.timezone,
    isActive: p.isActive !== false,
    location: pageLocationFromJsynq(p),
    availability: p.availability ?? [],
    bufferMinutes: p.bufferMinutes ?? 0,
    maxBookingsPerDay: p.maxBookingsPerDay ?? null,
    maxAdvance: p.maxAdvance,
    ownerId: String(p.calendarOwnerId ?? p.owner ?? ''),
    memberIds: p.availabilityMemberIds ?? [],
    crm: crm?.enabled && crm.projectId ? { projectId: crm.projectId, boardId: crm.boardId ?? '', columnId: crm.columnId ?? '' } : null,
    publicUrl: publicUrlOf(registry.token),
  };
};

const notFound = () => codedError(404, CALENDAR_ERROR_CODES.PAGE_NOT_FOUND, 'Booking page not found');

/** Booking pages of the workspace, only the ones the Attende registered. JSYNQ keeps the pages; the registry keeps the tokens. */
export class PagesService {
  constructor(private readonly o: { client: UserClient; userId: string; workspaceId: string }) {}

  private registryOf(bookingPageId: string) {
    return BookingPageRegistryModel.findOne({ workspaceId: this.o.workspaceId, bookingPageId }).lean();
  }

  async list(): Promise<AgendaBookingPage[]> {
    const rows = await BookingPageRegistryModel.find({ workspaceId: this.o.workspaceId }).lean();
    if (!rows.length) return [];
    const byId = new Map(rows.map((r) => [r.bookingPageId, r]));
    const pages = await this.o.client.listBookingPages();
    return pages.filter((p) => byId.has(String(p._id))).map((p) => pageFromJsynq(p, byId.get(String(p._id))!));
  }

  async create(input: PageInput): Promise<AgendaBookingPage> {
    const body: JsynqBookingPage = {
      title: input.title!,
      durationMinutes: input.durationMinutes!,
      timezone: input.timezone!,
      availability: input.availability!,
      scheduleWindow: { mode: 'now' },
      maxAdvance: input.maxAdvance!,
      ...(input.bufferMinutes !== undefined ? { bufferMinutes: input.bufferMinutes } : {}),
      ...(input.maxBookingsPerDay !== undefined ? { maxBookingsPerDay: input.maxBookingsPerDay } : {}),
      ...pageLocationToJsynq(input.location!),
      visibility: 'workspace',
      calendarOwnerId: input.ownerId ?? this.o.userId,
      ...(input.memberIds ? { availabilityMemberIds: input.memberIds } : {}),
      ...(input.crm ? { crmIntegration: { enabled: true, ...input.crm } } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    };
    const created = await this.o.client.createBookingPage(body);
    try {
      const row = await BookingPageRegistryModel.create({ token: String(created.token), bookingPageId: String(created._id), workspaceId: this.o.workspaceId, createdBy: this.o.userId });
      return pageFromJsynq(created, row);
    } catch (error) {
      // Without a registry row the page would be live in JSYNQ but invisible here, and a retry would make a second one.
      try {
        await this.o.client.deleteBookingPage(String(created._id));
      } catch (cleanup) {
        log.error('calendar.page_orphan_cleanup_failed', { workspaceId: this.o.workspaceId, bookingPageId: String(created._id), error: errMessage(cleanup) });
      }
      throw error;
    }
  }

  async get(id: string): Promise<AgendaBookingPage> {
    const row = await this.registryOf(id);
    if (!row) throw notFound();
    return pageFromJsynq(await this.o.client.getBookingPage(id), row);
  }

  async update(id: string, input: PageInput): Promise<AgendaBookingPage> {
    const row = await this.registryOf(id);
    if (!row) throw notFound();
    const body: Partial<JsynqBookingPage> = {};
    for (const k of ['title', 'durationMinutes', 'timezone', 'availability', 'bufferMinutes', 'maxBookingsPerDay', 'maxAdvance', 'isActive'] as const) {
      if (input[k] !== undefined) (body as Record<string, unknown>)[k] = input[k];
    }
    if (input.location) Object.assign(body, pageLocationToJsynq(input.location));
    if (input.ownerId) body.calendarOwnerId = input.ownerId;
    if (input.memberIds) body.availabilityMemberIds = input.memberIds;
    if (input.crm !== undefined) body.crmIntegration = input.crm ? { enabled: true, ...input.crm } : { enabled: false };
    return pageFromJsynq(await this.o.client.updateBookingPage(id, body), row);
  }

  async remove(id: string): Promise<void> {
    if (!(await this.registryOf(id))) throw notFound();
    try {
      await this.o.client.deleteBookingPage(id);
    } catch (error) {
      // Already gone in JSYNQ: still drop the registry row.
      if (!(error instanceof JsynqError && error.status === 404)) throw error;
    }
    await BookingPageRegistryModel.deleteOne({ workspaceId: this.o.workspaceId, bookingPageId: id });
  }
}
