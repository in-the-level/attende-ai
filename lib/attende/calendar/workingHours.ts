/**
 * Weekly hours of a booking page: one entry per open day (0 = Sunday … 6), each with "HH:mm" windows.
 * Pure helpers behind the weekly availability editor (choices in 15-minute steps that keep windows
 * ordered and apart) and the checks run before a save.
 */
export type HoursWindow = { start: string; end: string }
export type HoursDay = { day: number; windows: HoursWindow[] }
export type Availability = HoursDay[]

/** The Attende API's limit per day (`server/modules/calendar/handlers.ts`), so no saved page is ever locked. */
export const MAX_WINDOWS_PER_DAY = 12
/** Minutes between choices in the editor. */
export const CLOCK_STEP_MINUTES = 15
/** The last minute of the day: the latest a window can end ("HH:mm" has no 24:00). */
export const END_OF_DAY = "23:59"
const END_OF_DAY_MINUTES = 23 * 60 + 59
/** What switching a day on (or "+" on an empty day) adds. */
export const DEFAULT_WINDOW: HoursWindow = { start: "09:00", end: "17:00" }
/** A new page: Monday to Friday, 09:00–17:00. */
export const DEFAULT_AVAILABILITY: Availability = [1, 2, 3, 4, 5].map((day) => ({ day, windows: [{ ...DEFAULT_WINDOW }] }))

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

function minutes(time: string): number {
  const [h = 0, m = 0] = time.split(":").map(Number)
  return h * 60 + m
}

export type ScheduleDayProblem = "overlap" | "order" | "format" | "tooMany"

/**
 * What is wrong with each day the service would refuse: windows that overlap (touching is fine),
 * that end before they start, times that are not "HH:mm", or more than {@link MAX_WINDOWS_PER_DAY}
 * windows. Days without problems are left out.
 */
export function scheduleProblems(schedule: Availability): Partial<Record<number, ScheduleDayProblem>> {
  const problems: Partial<Record<number, ScheduleDayProblem>> = {}
  for (const day of schedule) {
    if (day.windows.length > MAX_WINDOWS_PER_DAY) {
      problems[day.day] = "tooMany"
      continue
    }
    if (day.windows.some((w) => !HHMM.test(w.start) || !HHMM.test(w.end))) {
      problems[day.day] = "format"
      continue
    }
    if (day.windows.some((w) => minutes(w.start) >= minutes(w.end))) {
      problems[day.day] = "order"
      continue
    }
    const sorted = sortWindows(day.windows)
    if (sorted.some((w, i) => i > 0 && minutes(w.start) < minutes(sorted[i - 1]!.end))) problems[day.day] = "overlap"
  }
  return problems
}

/** Why the schedule cannot be saved: no open day, or the first day (Monday first) with a problem. */
export type HoursError = { key: "none" } | { key: ScheduleDayProblem; day: number }

const SAVE_ORDER = [1, 2, 3, 4, 5, 6, 0]

export function hoursError(schedule: Availability): HoursError | null {
  if (!schedule.some((d) => d.windows.length > 0)) return { key: "none" }
  const problems = scheduleProblems(schedule)
  for (const day of SAVE_ORDER) {
    const problem = problems[day]
    if (problem) return { key: problem, day }
  }
  return null
}

function sortWindows(windows: HoursWindow[]): HoursWindow[] {
  return [...windows].sort((a, b) => minutes(a.start) - minutes(b.start))
}

/**
 * The schedule as saved: one entry per open day (ascending), windows sorted by start, times as
 * "HH:mm" ("9:00" → "09:00", "24:00" → "23:59"). Times that cannot be read stay as they are, so
 * {@link scheduleProblems} still reports them.
 */
export function normalizeSchedule(schedule: Availability): Availability {
  const byDay = new Map<number, HoursWindow[]>()
  for (const day of schedule) byDay.set(day.day, [...(byDay.get(day.day) ?? []), ...day.windows])
  return [...byDay.entries()]
    .filter(([, windows]) => windows.length > 0)
    .sort(([a], [b]) => a - b)
    .map(([day, windows]) => ({
      day,
      windows: sortWindows(windows.map(({ start, end }) => ({ start: normalizeClock(start) ?? start, end: normalizeClock(end) ?? end }))),
    }))
}

/** The seven weekdays starting at `weekStart` (0 = Sunday). */
export function weekdayOrder(weekStart: number): number[] {
  const start = ((Math.trunc(weekStart) % 7) + 7) % 7
  return Array.from({ length: 7 }, (_, i) => (start + i) % 7)
}

/** "HH:mm" for a number of minutes after midnight (clamped to the day). */
export function clockFromMinutes(total: number): string {
  const clamped = Math.min(END_OF_DAY_MINUTES, Math.max(0, Math.round(total)))
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`
}

/** Reads a stored time as "HH:mm": pads "9:00", drops seconds, reads "24:00" as the end of the day. Null when it is not a time. */
export function normalizeClock(raw: string | null | undefined): string | null {
  const match = typeof raw === "string" ? raw.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/) : null
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (h === 24 && m === 0) return END_OF_DAY
  if (h > 23 || m > 59) return null
  return clockFromMinutes(h * 60 + m)
}

/** The room a window has inside its day: from where the previous one ends to where the next starts. */
function windowBounds(windows: HoursWindow[], index: number): { lower: number; upper: number } {
  const previous = windows[index - 1]
  const next = windows[index + 1]
  return { lower: previous ? minutes(previous.end) : 0, upper: next ? minutes(next.start) : END_OF_DAY_MINUTES }
}

function stepsBetween(from: number, to: number): number[] {
  const out: number[] = []
  for (let m = Math.ceil(from / CLOCK_STEP_MINUTES) * CLOCK_STEP_MINUTES; m <= to; m += CLOCK_STEP_MINUTES) out.push(m)
  return out
}

function withCurrent(options: number[], current: string): string[] {
  const set = new Set(options)
  if (HHMM.test(current)) set.add(minutes(current))
  return [...set].sort((a, b) => a - b).map(clockFromMinutes)
}

/** Start times window `index` (of a sorted day) can take without touching its neighbours. The current start is always offered. */
export function startChoices(windows: HoursWindow[], index: number): string[] {
  const { lower, upper } = windowBounds(windows, index)
  return withCurrent(stepsBetween(lower, upper - 1), windows[index]?.start ?? "")
}

/** End times window `index` can take: after its start, up to the next window's start or {@link END_OF_DAY}. The current end is always offered. */
export function endChoices(windows: HoursWindow[], index: number): string[] {
  const window = windows[index]
  if (!window) return []
  const { upper } = windowBounds(windows, index)
  const options = stepsBetween(minutes(window.start) + 1, upper)
  if (upper > 0 && !options.includes(upper)) options.push(upper)
  return withCurrent(options, window.end)
}

/** The day's windows with window `index` starting at `start`; a window that would end before it starts keeps its length. */
export function withWindowStart(windows: HoursWindow[], index: number, start: string): HoursWindow[] {
  const window = windows[index]
  if (!window) return windows
  const { upper } = windowBounds(windows, index)
  const length = Math.max(CLOCK_STEP_MINUTES, minutes(window.end) - minutes(window.start))
  const end = minutes(window.end) > minutes(start) ? window.end : clockFromMinutes(Math.min(minutes(start) + length, upper))
  return sortWindows(windows.map((w, i) => (i === index ? { start, end } : w)))
}

/** The day's windows with window `index` ending at `end`. */
export function withWindowEnd(windows: HoursWindow[], index: number, end: string): HoursWindow[] {
  return sortWindows(windows.map((w, i) => (i === index ? { ...w, end } : w)))
}

/** The window "+" adds after the day's last one: an hour long, an hour after it. Null when the day is full. */
export function nextWindowAfter(windows: HoursWindow[]): HoursWindow | null {
  if (windows.length >= MAX_WINDOWS_PER_DAY) return null
  const last = sortWindows(windows).at(-1)
  if (!last) return { ...DEFAULT_WINDOW }
  const lastEnd = minutes(last.end)
  const gapStart = Math.ceil((lastEnd + 60) / CLOCK_STEP_MINUTES) * CLOCK_STEP_MINUTES
  if (gapStart + 60 <= END_OF_DAY_MINUTES) return { start: clockFromMinutes(gapStart), end: clockFromMinutes(gapStart + 60) }
  if (lastEnd + CLOCK_STEP_MINUTES > END_OF_DAY_MINUTES) return null
  return { start: clockFromMinutes(lastEnd), end: clockFromMinutes(Math.min(lastEnd + 60, END_OF_DAY_MINUTES)) }
}

/** The windows of `day` (empty when the day is off). */
export function dayWindows(schedule: Availability, day: number): HoursWindow[] {
  return schedule.find((entry) => entry.day === day)?.windows ?? []
}

/** The schedule with `day` set to `windows` (none = the day is off), normalized. */
export function withDayWindows(schedule: Availability, day: number, windows: HoursWindow[]): Availability {
  return normalizeSchedule([...schedule.filter((entry) => entry.day !== day), { day, windows }])
}

/** The schedule with the windows of `from` copied to every other open day. */
export function copyWindowsToWorkingDays(schedule: Availability, from: number): Availability {
  const windows = dayWindows(schedule, from)
  if (windows.length === 0) return normalizeSchedule(schedule)
  return normalizeSchedule(schedule.map((entry) => (entry.windows.length > 0 ? { day: entry.day, windows: windows.map((w) => ({ ...w })) } : entry)))
}
