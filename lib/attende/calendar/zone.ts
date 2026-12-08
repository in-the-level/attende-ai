// Time zone helpers ported from the JSYNQ calendar (lib/timezone.ts, lib/calendar/viewTimeZone.ts).
const DAY_MS = 24 * 60 * 60 * 1000

const fieldFormatters = new Map<string, Intl.DateTimeFormat>()

function fieldFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = fieldFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    })
    fieldFormatters.set(timeZone, formatter)
  }
  return formatter
}

/** The civil date/time fields of `instant` in `timeZone` (second precision). */
function zonedFields(instant: number, timeZone: string) {
  const parts: Record<string, number> = {}
  for (const part of fieldFormatter(timeZone).formatToParts(new Date(instant))) {
    if (part.type !== "literal") parts[part.type] = Number(part.value)
  }
  return {
    year: parts.year ?? 1970,
    month: (parts.month ?? 1) - 1,
    day: parts.day ?? 1,
    hour: (parts.hour ?? 0) % 24,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  }
}

/** Offset of `timeZone` from UTC at `instant`, in ms (positive east of Greenwich). */
function zoneOffsetMs(instant: number, timeZone: string): number {
  const f = zonedFields(instant, timeZone)
  const wholeSecond = instant - (((instant % 1000) + 1000) % 1000)
  return Date.UTC(f.year, f.month, f.day, f.hour, f.minute, f.second) - wholeSecond
}

/**
 * The instant at which `timeZone`'s wall clock reads `wallMs` (wall-clock fields packed as a UTC
 * timestamp). Around a DST change the offset is tried from both sides: an ambiguous wall time
 * (clocks going back) resolves to the earlier instant, a skipped one (clocks going forward) uses
 * the pre-change offset.
 */
function wallClockMsToUtcMs(wallMs: number, timeZone: string): number {
  const offsetBefore = zoneOffsetMs(wallMs - DAY_MS, timeZone)
  const offsetAfter = zoneOffsetMs(wallMs + DAY_MS, timeZone)
  const candidates = [wallMs - offsetBefore, wallMs - offsetAfter]
    .filter((instant) => instant + zoneOffsetMs(instant, timeZone) === wallMs)
    .sort((a, b) => a - b)
  return candidates[0] ?? wallMs - offsetBefore
}

/**
 * Converts a "wall clock" date/time — read from the date's LOCAL getters (getHours etc.), as
 * `utcToZonedTime` produces it — interpreted as civil time in `timeZone`, into the real instant.
 * Exact inverse of `utcToZonedTime` in any browser zone, milliseconds included.
 */
export function zonedTimeToUtc(wallClockDate: Date, timeZone: string): Date {
  const wallMs = Date.UTC(
    wallClockDate.getFullYear(),
    wallClockDate.getMonth(),
    wallClockDate.getDate(),
    wallClockDate.getHours(),
    wallClockDate.getMinutes(),
    wallClockDate.getSeconds(),
    wallClockDate.getMilliseconds()
  )
  return new Date(wallClockMsToUtcMs(wallMs, timeZone))
}

/**
 * Same as `zonedTimeToUtc`, but the wall clock is read from the date's UTC fields
 * (`new Date(Date.UTC(y, m, d, h, min))`) — immune to the browser's own DST gaps.
 */
export function utcFieldsWallClockToUtc(wallClockDate: Date, timeZone: string): Date {
  return new Date(wallClockMsToUtcMs(wallClockDate.getTime(), timeZone))
}

/** Converts a UTC instant into the "wall clock" date/time it represents in `timeZone` (as a Date whose getHours/getDate etc. reflect that zone), milliseconds preserved. */
export function utcToZonedTime(utcDate: Date, timeZone: string): Date {
  const instant = utcDate.getTime()
  const f = zonedFields(instant, timeZone)
  const ms = ((instant % 1000) + 1000) % 1000
  return new Date(f.year, f.month, f.day, f.hour, f.minute, f.second, ms)
}

/**
 * FullCalendar stays in local mode; to show the grid "in" another zone we feed it wall-clock
 * dates: a Date whose local getters read as that zone's civil time. `null` = the user's own zone.
 */
export function toViewZone(date: Date, viewTimeZone: string | null): Date {
  return viewTimeZone ? utcToZonedTime(date, viewTimeZone) : date
}

/** Inverse of `toViewZone`. */
export function fromViewZone(date: Date, viewTimeZone: string | null): Date {
  return viewTimeZone ? zonedTimeToUtc(date, viewTimeZone) : date
}
