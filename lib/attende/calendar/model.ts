import type { AgendaEvent, CalendarLocation } from "./types"

export const MAX_LINK_CHARS = 500
const HTTPS_RE = /^https:\/\/\S+$/

export type LocationErrorKey = "agendaLocationAddressRequired" | "agendaLocationLinkHttps" | "agendaLocationTooLong"

/** In person needs an address; an own link must be `https://` and at most 500 chars. Video and "none" are always fine. */
export function locationError(loc: CalendarLocation | null): LocationErrorKey | null {
  if (!loc || loc.kind === "jsynq_video") return null
  if (loc.kind === "in_person") {
    const address = loc.address.trim()
    if (!address) return "agendaLocationAddressRequired"
    return address.length > MAX_LINK_CHARS ? "agendaLocationTooLong" : null
  }
  const url = loc.url.trim()
  if (url.length > MAX_LINK_CHARS) return "agendaLocationTooLong"
  return HTTPS_RE.test(url) ? null : "agendaLocationLinkHttps"
}

export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const addDays = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes())
/** Weeks start on Monday. */
export const startOfWeek = (d: Date): Date => addDays(startOfDay(d), -((d.getDay() + 6) % 7))
export const startOfMonthGrid = (d: Date): Date => startOfWeek(new Date(d.getFullYear(), d.getMonth(), 1))
export const sameDay = (a: Date, b: Date): boolean => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

export const toDateInput = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
export const toTimeInput = (d: Date): string => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
export const fromInputs = (date: string, time: string): Date => new Date(`${date}T${time || "00:00"}`)

/** The visible days of a view and the [from, to) request range (at most 42 days, under the server's 62). */
export function visibleDays(view: "week" | "month" | "day", anchor: Date): Date[] {
  if (view === "day") return [startOfDay(anchor)]
  const first = view === "week" ? startOfWeek(anchor) : startOfMonthGrid(anchor)
  return Array.from({ length: view === "week" ? 7 : 42 }, (_, i) => addDays(first, i))
}
export function rangeOf(view: "week" | "month" | "day", anchor: Date): { from: string; to: string } {
  const days = visibleDays(view, anchor)
  return { from: days[0]!.toISOString(), to: addDays(days[days.length - 1]!, 1).toISOString() }
}

export const eventStart = (e: AgendaEvent): Date => new Date(e.start)
export const eventEnd = (e: AgendaEvent): Date => {
  const start = eventStart(e)
  const end = e.end ? new Date(e.end) : null
  // A missing or inverted end never makes a 0-minute block: show at least 30 minutes.
  return end && end.getTime() > start.getTime() ? end : new Date(start.getTime() + 30 * 60_000)
}

/** An all-day event stored at exactly 00:00:00.000Z is a calendar date, not an instant: place it by its UTC date in every zone. */
export const allDayDate = (e: AgendaEvent): Date => {
  const d = new Date(e.start)
  return d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0 ? new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) : d
}
export const allDayOn = (events: AgendaEvent[], day: Date): AgendaEvent[] => events.filter((e) => e.allDay && sameDay(allDayDate(e), day))
export const timedOn = (events: AgendaEvent[], day: Date): AgendaEvent[] =>
  events.filter((e) => !e.allDay && sameDay(eventStart(e), day)).sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime())

/** Position of a timed event inside a 24h column, in percent of the day. */
export function blockOf(e: AgendaEvent, day: Date): { top: number; height: number } {
  const dayStart = startOfDay(day).getTime()
  const startMin = Math.max(0, (eventStart(e).getTime() - dayStart) / 60_000)
  const endMin = Math.min(1440, (eventEnd(e).getTime() - dayStart) / 60_000)
  return { top: (startMin / 1440) * 100, height: Math.max(((endMin - startMin) / 1440) * 100, (20 / 1440) * 100) }
}

export type DayBlock = { event: AgendaEvent; top: number; height: number; col: number; cols: number }

/**
 * Timed events of a day with side-by-side columns for the ones that overlap (as drawn, minimum height included):
 * each cluster of overlapping events is split into as many columns as it needs; an event takes the first free one.
 */
export function layoutDay(events: AgendaEvent[], day: Date): DayBlock[] {
  const blocks = timedOn(events, day)
    .map((event) => ({ event, ...blockOf(event, day), col: 0, cols: 1 }))
    .sort((a, b) => a.top - b.top || b.height - a.height)
  // Positions are percentages: compare with a small tolerance so back-to-back events do not count as overlapping.
  const EPS = 1e-6
  let cluster: DayBlock[] = []
  let colEnds: number[] = []
  let clusterEnd = -1
  const close = () => {
    for (const b of cluster) b.cols = colEnds.length
    cluster = []
    colEnds = []
  }
  for (const b of blocks) {
    if (b.top >= clusterEnd - EPS) close()
    const free = colEnds.findIndex((end) => end <= b.top + EPS)
    b.col = free === -1 ? colEnds.length : free
    colEnds[b.col] = b.top + b.height
    cluster.push(b)
    clusterEnd = Math.max(clusterEnd, b.top + b.height)
  }
  close()
  return blocks
}
