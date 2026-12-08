import { EMPTY_STAGE, type StageSelection } from "lib/automations/botStage"
import { locationError } from "lib/attende/calendar/model"
import type { AgendaBookingPage, BookingPageInput, CalendarLocation } from "lib/attende/calendar/types"
import { type Availability, DEFAULT_AVAILABILITY, hoursError } from "lib/attende/calendar/workingHours"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { browserZone, isZone } from "./timeZones"

/** The booking page editor's working copy: exactly the fields of `BookingPageInput`. */
export type BookingDraft = {
  title: string
  /** `NaN` while a custom duration is not a whole number. */
  durationMinutes: number
  timezone: string
  availability: Availability
  /** 0 = no buffer. */
  bufferMinutes: number
  /** `null` = no daily limit. */
  maxBookingsPerDay: number | null
  maxAdvanceDays: number
  location: CalendarLocation | null
  /** "" = the signed-in user. */
  ownerId: string
  /** Extra people besides the owner. */
  memberIds: string[]
  stage: StageSelection
  isActive: boolean
}

/** The API's bounds (`server/modules/calendar/handlers.ts`). */
export const MAX_BUFFER_MINUTES = 1440
export const MAX_BOOKINGS_PER_DAY = 1000

/** The calendar service takes at most 10 extra people per page. */
export const MAX_PAGE_MEMBERS = 10

export function draftFromPage(page: AgendaBookingPage | null): BookingDraft {
  return {
    title: page?.title ?? "",
    durationMinutes: page?.durationMinutes ?? 30,
    timezone: page?.timezone ?? browserZone(),
    availability: page?.availability ?? DEFAULT_AVAILABILITY,
    bufferMinutes: page?.bufferMinutes ?? 0,
    maxBookingsPerDay: page?.maxBookingsPerDay ?? null,
    maxAdvanceDays: page?.maxAdvance?.value ?? 30,
    location: page?.location ?? { kind: "jsynq_video" },
    ownerId: page?.ownerId ?? "",
    // The owner is never one of the extra members; never list or send them there.
    memberIds: page?.memberIds.filter((id) => id !== page.ownerId) ?? [],
    stage: page?.crm ?? EMPTY_STAGE,
    isActive: page?.isActive ?? true,
  }
}

const whole = (n: number, min: number) => Number.isInteger(n) && n >= min

/** Problems are shown inline (weekly hours, location) when this is `"inline"`. */
export type DraftError = AgendaTranslationKey | "inline"

/** Step 1: name, duration, time zone, weekly hours, booking window and limits. */
export function stepOneError(d: BookingDraft): DraftError | null {
  if (!d.title.trim()) return "agendaTitleRequired"
  if (!whole(d.durationMinutes, 5) || d.durationMinutes > 1440) return "agendaPageDurationInvalid"
  if (!isZone(d.timezone)) return "agendaPageTimezoneInvalid"
  if (hoursError(d.availability)) return "inline"
  if (!whole(d.bufferMinutes, 0) || !whole(d.maxAdvanceDays, 0) || (d.maxBookingsPerDay !== null && !whole(d.maxBookingsPerDay, 1))) return "agendaPageNumberInvalid"
  if (d.bufferMinutes > MAX_BUFFER_MINUTES) return "agendaPageBufferTooLarge"
  if (d.maxBookingsPerDay !== null && d.maxBookingsPerDay > MAX_BOOKINGS_PER_DAY) return "agendaPageMaxPerDayTooLarge"
  return null
}

const crmStarted = (s: StageSelection) => Boolean(s.projectId || s.boardId || s.columnId)
const crmComplete = (s: StageSelection) => Boolean(s.projectId && s.boardId && s.columnId)

/** Step 2: location, hosts and CRM stage. */
export function stepTwoError(d: BookingDraft): DraftError | null {
  if (!d.location) return "agendaPageLocationRequired"
  if (locationError(d.location)) return "inline"
  if (d.memberIds.filter((id) => id !== d.ownerId).length > MAX_PAGE_MEMBERS) return "agendaPageMembersMax"
  if (crmStarted(d.stage) && !crmComplete(d.stage)) return "agendaPageCrmIncomplete"
  return null
}

/**
 * The body sent to the API. Editing (`page` set): a cleared CRM stage is sent as `null` (creating
 * leaves it out), and `isActive` only when it changed, so a save never undoes a switch flipped on the card meanwhile.
 */
export function inputFromDraft(d: BookingDraft, page: AgendaBookingPage | null): BookingPageInput {
  const editing = page !== null
  return {
    title: d.title.trim(),
    durationMinutes: d.durationMinutes,
    timezone: d.timezone,
    availability: d.availability,
    bufferMinutes: d.bufferMinutes,
    maxBookingsPerDay: d.maxBookingsPerDay,
    maxAdvance: { value: d.maxAdvanceDays, unit: "days" },
    location: d.location ?? undefined,
    memberIds: d.memberIds.filter((id) => id !== d.ownerId),
    ...(d.ownerId ? { ownerId: d.ownerId } : {}),
    ...(crmComplete(d.stage) ? { crm: { projectId: d.stage.projectId, boardId: d.stage.boardId, columnId: d.stage.columnId } } : editing ? { crm: null } : {}),
    ...(!page || d.isActive !== page.isActive ? { isActive: d.isActive } : {}),
  }
}
