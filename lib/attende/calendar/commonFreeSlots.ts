import { utcToZonedTime, zonedTimeToUtc } from "./zone"

export type BusyInterval = { start: string | Date; end: string | Date }
export type CommonFreeSlot = { start: Date; end: Date }

/** Candidate starts are tried every half hour from the window's start. */
const STEP_MS = 30 * 60 * 1000

function parseHm(value: string): { h: number; m: number } {
  const [h = 0, m = 0] = value.split(":").map((part) => Number(part))
  return { h: Number.isFinite(h) ? h : 0, m: Number.isFinite(m) ? m : 0 }
}

/** `hh:mm` on the civil day of `day` in `zone`, as a real instant. */
export function wallTimeOn(day: Date, zone: string, hm: string): Date {
  const wall = utcToZonedTime(day, zone)
  const { h, m } = parseHm(hm)
  return zonedTimeToUtc(new Date(wall.getFullYear(), wall.getMonth(), wall.getDate(), h, m, 0, 0), zone)
}

/**
 * Up to `max` non-overlapping slots of `durationMin` on the civil day of `day` (in `viewZone`),
 * inside `windowStart`–`windowEnd`, where none of `people` is busy. Only the listed people count
 * (the caller leaves out anyone whose calendar it can't see). Slots start on the half hour of the
 * window; `notBefore` skips slots that start earlier (e.g. "now" on today).
 */
export function commonFreeSlots(
  busyByUser: Record<string, BusyInterval[] | undefined>,
  people: string[],
  day: Date,
  viewZone: string,
  durationMin: number,
  windowStart = "08:00",
  windowEnd = "18:00",
  max = 3,
  notBefore?: Date
): CommonFreeSlot[] {
  if (durationMin <= 0 || max <= 0) return []
  const from = wallTimeOn(day, viewZone, windowStart).getTime()
  const to = wallTimeOn(day, viewZone, windowEnd).getTime()
  const duration = durationMin * 60 * 1000
  if (to - from < duration) return []

  const busy: { start: number; end: number }[] = []
  for (const id of new Set(people)) {
    for (const block of busyByUser[id] ?? []) {
      const start = new Date(block.start).getTime()
      const end = new Date(block.end).getTime()
      if (Number.isNaN(start) || Number.isNaN(end) || end <= from || start >= to) continue
      busy.push({ start, end })
    }
  }

  const earliest = notBefore ? notBefore.getTime() : -Infinity
  const slots: CommonFreeSlot[] = []
  let cursor = from
  while (cursor + duration <= to && slots.length < max) {
    const end = cursor + duration
    const blocked = cursor < earliest || busy.some((b) => b.start < end && b.end > cursor)
    if (blocked) {
      cursor += STEP_MS
      continue
    }
    slots.push({ start: new Date(cursor), end: new Date(end) })
    cursor = end
  }
  return slots
}

/**
 * The common free windows (merged gaps, not fixed-length slots) of `people` on the civil day of
 * `day` in `viewZone`, inside `windowStart`–`windowEnd`, at least `minMinutes` long. Side-by-side
 * view "Livre para todos". `notBefore` (e.g. now, on today) trims the windows' starts; a trimmed
 * start is rounded up to the next quarter hour.
 */
export function commonFreeWindows(
  busyByUser: Record<string, BusyInterval[] | undefined>,
  people: string[],
  day: Date,
  viewZone: string,
  minMinutes = 30,
  windowStart = "09:00",
  windowEnd = "18:00",
  notBefore?: Date
): CommonFreeSlot[] {
  let from = wallTimeOn(day, viewZone, windowStart).getTime()
  const to = wallTimeOn(day, viewZone, windowEnd).getTime()
  if (notBefore && notBefore.getTime() > from) {
    const quarter = 15 * 60 * 1000
    from = Math.ceil(notBefore.getTime() / quarter) * quarter
  }
  const min = Math.max(1, minMinutes) * 60 * 1000
  if (to - from < min) return []

  const busy: { start: number; end: number }[] = []
  for (const id of new Set(people)) {
    for (const block of busyByUser[id] ?? []) {
      const start = new Date(block.start).getTime()
      const end = new Date(block.end).getTime()
      if (Number.isNaN(start) || Number.isNaN(end) || end <= from || start >= to || end <= start) continue
      busy.push({ start, end })
    }
  }
  busy.sort((a, b) => a.start - b.start)

  const windows: CommonFreeSlot[] = []
  let cursor = from
  for (const block of busy) {
    if (block.start - cursor >= min) windows.push({ start: new Date(cursor), end: new Date(block.start) })
    cursor = Math.max(cursor, block.end)
  }
  if (to - cursor >= min) windows.push({ start: new Date(cursor), end: new Date(to) })
  return windows
}
