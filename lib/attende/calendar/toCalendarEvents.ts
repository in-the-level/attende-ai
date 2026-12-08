import type { EventInput } from "@fullcalendar/core"
import { colleagueColor } from "./colleagueColors"
import { addDays, allDayDate, eventEnd, eventStart, startOfDay } from "./model"
import type { AgendaEvent } from "./types"

const HEX = /^#?([0-9a-f]{6})$/i

function hexToRgb(hex: string): [number, number, number] | null {
  const digits = HEX.exec(hex.trim())?.[1]
  if (!digits) return null
  const n = parseInt(digits, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** `amount` of `toward` mixed into `hex` (0 = hex, 1 = toward). Non-hex input comes back unchanged. */
export function mixHex(hex: string, toward: "#FFFFFF" | "#000000", amount: number): string {
  const from = hexToRgb(hex)
  const to = hexToRgb(toward)
  if (!from || !to) return hex
  const mixed = from.map((value, i) => Math.round(value + ((to[i] ?? value) - value) * amount))
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("")}`.toUpperCase()
}

/** Light chip in a person's color: tinted ground, mid border, dark ink. */
export function calendarChipColors(color: string) {
  return {
    backgroundColor: mixHex(color, "#FFFFFF", 0.86),
    borderColor: mixHex(color, "#FFFFFF", 0.45),
    textColor: mixHex(color, "#000000", 0.6),
  }
}

/** Busy-only blocks: grey ground and ink, the owner's color only on the border. */
function busyChipColors(color: string) {
  return { backgroundColor: "#F6F6FA", borderColor: mixHex(color, "#FFFFFF", 0.45), textColor: "#605E70" }
}

export type CalendarEventProps = { event: AgendaEvent }

const isLocalMidnight = (d: Date) =>
  d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0

/**
 * The exclusive end day of an all-day event: the day after its last day. No end (the API's usual
 * shape) means one day; an end at midnight is already exclusive; an end inside a day includes it.
 */
function allDayEnd(e: AgendaEvent, start: Date): Date {
  if (!e.end) return addDays(start, 1)
  const end = allDayDate({ ...e, start: e.end })
  const exclusive = isLocalMidnight(end) ? startOfDay(end) : addDays(startOfDay(end), 1)
  return exclusive.getTime() > start.getTime() ? exclusive : addDays(start, 1)
}

/**
 * `AgendaEvent` → FullCalendar `EventInput` (local mode). All-day events are local calendar days
 * (`allDayDate`, end exclusive); timed events keep at least 30 minutes (`eventEnd`). Colors follow
 * the owner (`colleagueColor`); busy-only events get the "Busy" title and a muted chip.
 */
export function toCalendarEvents(
  events: AgendaEvent[],
  opts: { busyTitle: string; colorOf?: (ownerId: string) => string }
): EventInput[] {
  const colorOf = opts.colorOf ?? colleagueColor
  return events.map((e) => {
    const color = colorOf(e.ownerId)
    const start = e.allDay ? allDayDate(e) : eventStart(e)
    const end = e.allDay ? allDayEnd(e, start) : eventEnd(e)
    const props: CalendarEventProps = { event: e }
    return {
      id: e.id,
      title: e.busyOnly ? opts.busyTitle : e.title,
      start,
      end,
      allDay: e.allDay,
      editable: e.editable && !e.busyOnly,
      // The server stores all-day events as one day: they move, but never stretch.
      ...(e.allDay ? { durationEditable: false } : {}),
      ...(e.busyOnly ? busyChipColors(color) : calendarChipColors(color)),
      classNames: [
        "cal-event",
        ...(e.busyOnly ? ["cal-event--busy"] : []),
        ...(e.editable ? [] : ["cal-event--readonly"]),
      ],
      extendedProps: props,
    }
  })
}
