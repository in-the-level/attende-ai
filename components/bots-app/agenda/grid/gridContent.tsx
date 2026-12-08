"use client"

import type { DayHeaderContentArg, EventContentArg } from "@fullcalendar/core"
import { format } from "date-fns"
import type { Locale } from "date-fns"
import { Lock1 } from "iconsax-react"
import { Bot, Link2 } from "lucide-react"
import { cn } from "@/lib/utils"
import type { CalendarEventProps } from "lib/attende/calendar/toCalendarEvents"

function durationLabel(start: Date, end: Date): string {
  const totalMinutes = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60_000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`
  return hours > 0 ? `${hours}h` : `${minutes}m`
}

/** Event chip: title + time (timed, when tall enough), title (all day), duration (drag mirror). */
export function renderGridEventContent(arg: EventContentArg, labels: { newEvent: string; untitled: string; badgeAgent: string; badgeLink: string }) {
  const { event } = arg
  if (arg.isMirror && event.start && event.end && !event.extendedProps.event) {
    return (
      <div className="flex size-full flex-col justify-between gap-0.5 overflow-hidden px-1.5 py-1">
        <span className="truncate text-body-11 font-semibold text-primary-darkest">{labels.newEvent}</span>
        <span className="truncate text-body-10 text-primary-dark">{durationLabel(event.start, event.end)}</span>
      </div>
    )
  }

  const source = (event.extendedProps as Partial<CalendarEventProps>).event
  const title = event.title || labels.untitled
  const locked = Boolean(source && !source.editable && !source.busyOnly)
  const Icon = locked ? Lock1 : null
  const badge = source?.origin === "agent" ? { Glyph: Bot, label: labels.badgeAgent } : source?.origin === "booking_page" ? { Glyph: Link2, label: labels.badgeLink } : null
  const badgeEl = (size: number) =>
    badge && <badge.Glyph size={size} className="shrink-0" role="img" aria-label={badge.label} data-testid="origin-badge"><title>{badge.label}</title></badge.Glyph>

  if (event.allDay || arg.view.type === "dayGridMonth") {
    return (
      <div className="flex size-full min-w-0 items-center gap-1 overflow-hidden px-1.5 py-0.5">
        {Icon && <Icon size={12} className="shrink-0" aria-hidden />}
        {!event.allDay && arg.timeText && (
          <span className="shrink-0 text-body-10 tabular-nums opacity-80">{arg.timeText}</span>
        )}
        <span className="truncate text-body-11 font-semibold">{title}</span>
        {badgeEl(11)}
      </div>
    )
  }

  const isShort = event.start && event.end ? event.end.getTime() - event.start.getTime() < 45 * 60_000 : false
  return (
    <div className="flex size-full min-w-0 flex-col gap-px overflow-hidden px-1.5 py-[3px]">
      <span className="flex min-w-0 items-center gap-1">
        {Icon && <Icon size={11} className="shrink-0" aria-hidden />}
        {isShort && arg.timeText && (
          <span className="shrink-0 text-body-10 tabular-nums opacity-80">{arg.timeText}</span>
        )}
        <span className="truncate text-body-11 font-semibold leading-tight">{title}</span>
        {badgeEl(11)}
      </span>
      {!isShort && arg.timeText && (
        <span className="truncate text-body-10 tabular-nums leading-tight opacity-85">{arg.timeText}</span>
      )}
    </div>
  )
}

/**
 * Column header: weekday + day number, today highlighted. Month view shows the weekday only.
 * `todayKey` is today's `yyyy-MM-dd`.
 */
export function renderDayHeader(
  arg: DayHeaderContentArg,
  opts: { locale: Locale; weekdayToken: string; todayKey: string }
) {
  const weekday = format(arg.date, opts.weekdayToken, { locale: opts.locale })
  if (arg.view.type === "dayGridMonth") {
    return <span className="text-body-12 font-medium capitalize text-neutral-400">{weekday}</span>
  }
  const isToday = format(arg.date, "yyyy-MM-dd") === opts.todayKey
  return (
    <span className="flex items-center justify-center gap-1.5 py-2">
      <span className={cn("text-body-12 font-medium capitalize", isToday ? "text-primary-dark" : "text-neutral-400")}>
        {weekday}
      </span>
      <span
        className={cn(
          "flex size-7 items-center justify-center rounded-full text-body-14 font-semibold",
          isToday ? "bg-primary-dark text-white" : "text-neutral-800"
        )}
      >
        {format(arg.date, "d")}
      </span>
    </span>
  )
}
