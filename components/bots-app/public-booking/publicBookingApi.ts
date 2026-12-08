import { timeZoneShortLabel } from "lib/attende/calendar/timeZoneLabels"
import type { CalendarLocation } from "lib/attende/calendar/types"
import type { PublicBookingKey } from "lib/i18n/translations/attende/publicBooking"
import type { ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"

export type PublicBookingPage = {
  title: string
  durationMinutes: number
  timezone: string
  location: CalendarLocation
  company: { name: string; logoUrl: string | null }
}

export type PublicSlot = { start: string; end: string }

export type PublicT = (key: PublicBookingKey, replacements?: Record<string, string | number>) => string

export const INTL_LOCALES: Record<ShellLanguage, string> = { english: "en-US", portuguese: "pt-BR", spanish: "es" }

/** Attende error codes the visitor can act on; anything else is the generic message. */
export const ERROR_KEYS: Record<string, PublicBookingKey> = {
  SLOT_TAKEN: "pbErrSlotTaken",
  BOOKING_BUSY: "pbErrBusy",
  BOOKING_REJECTED: "pbErrRejected",
  BOOKING_UNAVAILABLE: "pbErrUnavailable",
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string | undefined }

/** The Attende API wraps data as `{ success, data }` and errors as `{ error, code, reference, details }`; the UI branches on the code only. */
export async function callPublic<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, init)
    let body: unknown = null
    try {
      body = await response.json()
    } catch {
      body = null
    }
    const record = (body && typeof body === "object" ? body : {}) as { data?: T; reference?: unknown; details?: { code?: unknown } }
    if (!response.ok) {
      const code = typeof record.reference === "string" ? record.reference : typeof record.details?.code === "string" ? record.details.code : undefined
      return { ok: false, status: response.status, code }
    }
    return { ok: true, data: ("data" in record ? record.data : body) as T }
  } catch {
    return { ok: false, status: 0, code: undefined }
  }
}

export function detectTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}

/** "yyyy-MM-dd" of an instant in `timeZone`. */
export function zoneDayKey(at: string | Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at))
}

/** A local Date standing for a calendar day (its local y/m/d), from a "yyyy-MM-dd" key. */
export function dateOfKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number) as [number, number, number]
  return new Date(year, month - 1, day)
}

/**
 * The fetch window of a visible month. The grid's dates are calendar days of the visitor's zone, so the window reaches
 * 14 h past each end (the widest UTC offset) and the page keeps only the slots whose day falls in the month. Never
 * starts in the past and stays a little over one month, well under the slots range limit.
 */
export function monthRange(month: Date, now: Date = new Date()): { from: Date; to: Date } {
  const pad = 14 * 3_600_000
  const start = Date.UTC(month.getFullYear(), month.getMonth(), 1) - pad
  const end = Date.UTC(month.getFullYear(), month.getMonth() + 1, 1) + pad
  return { from: new Date(Math.max(start, now.getTime())), to: new Date(end) }
}

/**
 * "Sao Paulo (GMT-3)" with the offset in force at the slot (or, for a picked day, its midday), not today: a booking
 * across a DST change shows the offset of the meeting itself.
 */
export function zoneLabelAt(timeZone: string, at: PublicSlot | Date | null): string {
  if (!at) return timeZoneShortLabel(timeZone)
  if (at instanceof Date) {
    const key = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`
    return timeZoneShortLabel(timeZone, new Date(`${key}T12:00:00.000Z`))
  }
  return timeZoneShortLabel(timeZone, new Date(at.start))
}
