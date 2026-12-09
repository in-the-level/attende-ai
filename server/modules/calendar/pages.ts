import 'server-only';
import { env } from '../../config/env';
import { codedError } from '../../lib/errors';
import { errMessage, log } from '../../lib/logger';
import { JsynqError, type UserClient } from '../../lib/jsynq';
import type { JsynqBookingPage } from '../../lib/jsynq/calendarTypes';
import { pageLocationFromJsynq, pageLocationToJsynq, type CalendarLocation } from './location';
import { AgentSetupModel } from '../agents/models';
import { BookingPageRegistryModel, type IBookingPageRegistry } from './models';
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

/**
 * The form of every page the Attende creates: name and e-mail as JSYNQ seeds them (`isDefault`, so its
 * `seededFieldRoles` gives them the `name` / `email` roles) plus a required WhatsApp number. Without `fields`
 * JSYNQ seeds only name + e-mail and the visitor's phone would be dropped. `role` is set by JSYNQ, never sent.
 */
export const DEFAULT_PAGE_FIELDS: NonNullable<JsynqBookingPage['fields']> = [
  { type: 'short-text', label: 'Full name', required: true, order: 0, isDefault: true },
  { type: 'email', label: 'Email address', required: true, order: 1, isDefault: true },
  { type: 'phone', label: 'WhatsApp', required: true, order: 2, isDefault: false },
];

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

/**
 * Booking pages of the workspace. JSYNQ keeps the pages; the registry keeps the tokens `/agendar/<token>` serves.
 * Pages made in JSYNQ itself are registered the first time they are listed, so they show here like the ones the
 * Attende created.
 */
export class PagesService {
  constructor(private readonly o: { client: UserClient; userId: string; workspaceId: string }) {}

  private registryOf(bookingPageId: string) {
    return BookingPageRegistryModel.findOne({ workspaceId: this.o.workspaceId, bookingPageId }).lean();
  }

  async list(): Promise<AgendaBookingPage[]> {
    // JSYNQ scopes `GET /api/booking-pages` to the workspace of the caller's token and to the pages they may see.
    const pages = (await this.o.client.listBookingPages()).filter((p) => p._id);
    if (!pages.length) return [];
    const ids = pages.map((p) => String(p._id));
    const rows = await this.adopt(pages, await BookingPageRegistryModel.find({ bookingPageId: { $in: ids } }).lean<IBookingPageRegistry[]>());
    // A row of another workspace means the id is not this workspace's to show; leave the page out.
    const byId = new Map(rows.filter((r) => r.workspaceId === this.o.workspaceId).map((r) => [r.bookingPageId, r]));
    return pages.filter((p) => byId.has(String(p._id))).map((p) => pageFromJsynq(p, byId.get(String(p._id))!));
  }

  /** Registers the listed pages that have no row yet (made in JSYNQ, not through the Attende), with JSYNQ's token. */
  private async adopt(pages: JsynqBookingPage[], rows: IBookingPageRegistry[]): Promise<IBookingPageRegistry[]> {
    const known = new Set(rows.map((r) => r.bookingPageId));
    const missing = pages.filter((p) => !known.has(String(p._id)) && p.token);
    if (!missing.length) return rows;
    try {
      await BookingPageRegistryModel.bulkWrite(
        missing.map((p) => ({
          updateOne: {
            filter: { bookingPageId: String(p._id) },
            update: { $setOnInsert: { token: String(p.token), bookingPageId: String(p._id), workspaceId: this.o.workspaceId, createdBy: this.o.userId } },
            upsert: true,
          },
        })),
        { ordered: false }
      );
    } catch (error) {
      // A concurrent list registering the same page, or a token clash: the pages that did register still show.
      log.warn('calendar.page_adopt_failed', { workspaceId: this.o.workspaceId, error: errMessage(error) });
    }
    return BookingPageRegistryModel.find({ bookingPageId: { $in: pages.map((p) => String(p._id)) } }).lean<IBookingPageRegistry[]>();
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
      fields: DEFAULT_PAGE_FIELDS.map((f) => ({ ...f })),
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
    const updated = pageFromJsynq(await this.o.client.updateBookingPage(id, body), row);
    if (input.isActive === false) await this.releaseAgents(id);
    return updated;
  }

  /**
   * Turns scheduling off on the Attende agents that book through this page: JSYNQ ignores an inactive or deleted
   * page and would book straight on the owner's calendar, without the page's hours. A failure is logged and the
   * saved id kept, so the agent editor warns about the page; it never blocks the page change itself.
   */
  private async releaseAgents(bookingPageId: string): Promise<void> {
    const agents = await AgentSetupModel.find({ workspaceId: this.o.workspaceId, calendarBookingPageId: bookingPageId }, { agentId: 1 }).lean();
    for (const agent of agents) {
      try {
        if (agent.agentId) await this.o.client.setAgentCalendarAccess(agent.agentId, null);
        await AgentSetupModel.updateOne({ _id: agent._id, workspaceId: this.o.workspaceId }, { $set: { calendarBookingPageId: null } });
      } catch (error) {
        log.error('calendar.page_agent_release_failed', { workspaceId: this.o.workspaceId, bookingPageId, setupId: String(agent._id), error: errMessage(error) });
      }
    }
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
    await this.releaseAgents(id);
  }
}
