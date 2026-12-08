"use client"

import type {
  CalendarApi,
  DateSelectArg,
  DayCellContentArg,
  DayHeaderContentArg,
  EventClickArg,
  EventContentArg,
  EventDropArg,
  LocaleInput,
  MoreLinkArg,
  MoreLinkContentArg,
  ViewMountArg,
} from "@fullcalendar/core"
import esLocale from "@fullcalendar/core/locales/es"
import ptBrLocale from "@fullcalendar/core/locales/pt-br"
import dayGridPlugin from "@fullcalendar/daygrid"
import interactionPlugin, { type DateClickArg, type EventResizeDoneArg } from "@fullcalendar/interaction"
import FullCalendar from "@fullcalendar/react"
import timeGridPlugin from "@fullcalendar/timegrid"
import { format } from "date-fns"
import type { Locale } from "date-fns"
import { enUS, es, ptBR } from "date-fns/locale"
import { Add } from "iconsax-react"
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { CalendarEventProps } from "lib/attende/calendar/toCalendarEvents"
import { toCalendarEvents } from "lib/attende/calendar/toCalendarEvents"
import type { AgendaEvent, AgendaView } from "lib/attende/calendar/types"
import type { Language } from "lib/i18n/translations/profile"
import { MoreEventsList } from "./grid/MoreEventsList"
import { renderDayHeader, renderGridEventContent } from "./grid/gridContent"
import { useAgendaT } from "./useAgendaT"
import "./CalendarWeekGrid.css"

const PLUGINS = [dayGridPlugin, timeGridPlugin, interactionPlugin]
const VIEWS = {
  timeGridWeek: { dayMaxEvents: 2 },
  timeGridDay: { dayMaxEvents: 2 },
  dayGridMonth: { dayMaxEvents: 5 },
}
export const FC_VIEW: Record<AgendaView, "timeGridDay" | "timeGridWeek" | "dayGridMonth"> = {
  day: "timeGridDay",
  week: "timeGridWeek",
  month: "dayGridMonth",
}
/** Working hours shading: Monday to Friday, 08:00–18:00. */
export const BUSINESS_HOURS = { daysOfWeek: [1, 2, 3, 4, 5], startTime: "08:00", endTime: "18:00" }
/** Weeks start on Monday, like the request range (`rangeOf`). */
const FIRST_DAY = 1

const DATE_FNS_LOCALE: Record<Language, Locale> = { english: enUS, portuguese: ptBR, spanish: es }
/** `undefined` lets FullCalendar use its default (English) bundle. */
const FC_LOCALE: Record<Language, LocaleInput | undefined> = {
  english: undefined,
  portuguese: ptBrLocale,
  spanish: esLocale,
}
const INTL_LOCALE: Record<Language, string> = { english: "en-US", portuguese: "pt-BR", spanish: "es" }

export type CalendarWeekGridProps = {
  events: AgendaEvent[]
  view: AgendaView
  /** The day the grid shows (any instant of it). */
  date: Date
  /** A range picked on the grid: a drag on the time grid, a double-click, or the month cell "+". */
  onCreate: (start: Date, end: Date, allDay: boolean) => void
  onOpen: (event: AgendaEvent) => void
  /**
   * Drag or resize of an event. Resolve `false` (or reject) to snap it back. Timed instants are
   * rounded to 15 minutes. `allDay` = dropped in the all-day row: `start` is then the local midnight
   * of the day and `end` is `null` (ignored: the server stores all-day events as a single day).
   */
  onMove: (event: AgendaEvent, start: Date, end: Date | null, allDay: boolean) => Promise<boolean | void>
}

const QUARTER_MS = 15 * 60_000
const roundToQuarterHour = (d: Date) => new Date(Math.round(d.getTime() / QUARTER_MS) * QUARTER_MS)

function scrollTimeNear(now: Date): string {
  const hours = Math.max(0, now.getHours() - 1)
  return `${String(hours).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:00`
}

function sourceOf(arg: { event: { extendedProps: Record<string, unknown> } }): AgendaEvent | undefined {
  return (arg.event.extendedProps as Partial<CalendarEventProps>).event
}

/**
 * FullCalendar listens to native pointer events on its own elements (dateClick, selection), which
 * React's synthetic `stopPropagation` cannot stop: block them natively on the month cell "+".
 */
const GRID_POINTER_EVENTS = ["mousedown", "pointerdown", "touchstart", "dblclick"] as const
const stopNative = (e: Event) => e.stopPropagation()
function stopGridPointer(el: HTMLButtonElement | null) {
  if (!el || el.dataset.gridStop) return
  el.dataset.gridStop = "1"
  for (const type of GRID_POINTER_EVENTS) el.addEventListener(type, stopNative)
}

function useIsMobile() {
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return
    const mq = window.matchMedia("(max-width: 767px)")
    const update = () => setMobile(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])
  return mobile
}

/**
 * FullCalendar week/day/month grid in the browser's zone. Options and callbacks are stable
 * (callbacks read the latest props from a ref), so a parent re-render does not rebuild the
 * calendar; view and date changes go through the API instead of a remount.
 */
function CalendarWeekGridImpl(props: CalendarWeekGridProps) {
  const { events, view, date } = props
  const { t, language } = useAgendaT()
  const isMobile = useIsMobile()
  const calendarRef = useRef<FullCalendar>(null)
  const latest = useRef(props)
  latest.current = props

  const locale = DATE_FNS_LOCALE[language] ?? enUS
  const fcLocale = FC_LOCALE[language]
  // date-fns pt-BR returns the full weekday for "EEE"; its short form is the 6-E token.
  const weekdayToken = language === "portuguese" ? "EEEEEE" : "EEE"
  const timeFormat = useMemo(
    () => ({ hour: "numeric" as const, minute: "2-digit" as const, hour12: language === "english" }),
    [language]
  )

  const busyTitle = t("agendaBusy")
  const calendarEvents = useMemo(() => toCalendarEvents(events, { busyTitle }), [events, busyTitle])

  const [initial] = useState(() => ({ view: FC_VIEW[view], date, scrollTime: scrollTimeNear(new Date()) }))
  const api = useCallback((): CalendarApi | undefined => calendarRef.current?.getApi(), [])

  // View / date changes go through the API (no remount). FullCalendar re-renders its React content
  // with `flushSync`, which React refuses inside its commit phase, so the calls run in a microtask,
  // right after the commit and still before paint.
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      const calendar = api()
      if (!cancelled && calendar && calendar.view.type !== FC_VIEW[view]) calendar.changeView(FC_VIEW[view])
    })
    return () => {
      cancelled = true
    }
  }, [api, view])
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      const calendar = api()
      if (cancelled || !calendar) return
      if (calendar.getDate().getTime() !== date.getTime()) calendar.gotoDate(date)
    })
    return () => {
      cancelled = true
    }
  }, [api, date, view])

  // ---- Interaction ------------------------------------------------------------------------------

  const [hint, setHint] = useState<{ x: number; y: number } | null>(null)
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (hintTimerRef.current && clearTimeout(hintTimerRef.current)), [])

  const handleDateClick = useCallback((info: DateClickArg) => {
    if (info.jsEvent.detail === 2) {
      setHint(null)
      const start = info.date
      const end = info.allDay
        ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)
        : new Date(start.getTime() + 30 * 60_000)
      latest.current.onCreate(start, end, info.allDay)
      return
    }
    setHint({ x: info.jsEvent.clientX, y: info.jsEvent.clientY })
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
    hintTimerRef.current = setTimeout(() => setHint(null), 2000)
  }, [])

  /** Timed selections stay inside one day; all-day selections may span days. */
  const selectAllow = useCallback((span: { start: Date; end: Date; allDay: boolean }) => {
    if (span.allDay) return true
    const endInclusive = new Date(span.end.getTime() - 1)
    return format(span.start, "yyyy-MM-dd") === format(endInclusive, "yyyy-MM-dd")
  }, [])

  const handleSelect = useCallback((info: DateSelectArg) => {
    info.view.calendar.unselect()
    setHint(null)
    const [a, b] = info.start <= info.end ? [info.start, info.end] : [info.end, info.start]
    latest.current.onCreate(a, b, info.allDay)
  }, [])

  const handleEventClick = useCallback((info: EventClickArg) => {
    const source = sourceOf(info)
    if (source) latest.current.onOpen(source)
  }, [])

  const commitMove = useCallback(async (info: EventDropArg | EventResizeDoneArg) => {
    const { event, oldEvent } = info
    const source = sourceOf(info)
    // Not editable / busy-only events are locked already (`editable: false`); belt and braces.
    if (!source || !source.editable || source.busyOnly || !event.start) {
      info.revert()
      return
    }
    // All-day results carry the day only (single-day events on the server).
    if (event.allDay) {
      const ok = await latest.current.onMove(source, event.start, null, true).catch(() => false)
      if (ok === false) info.revert()
      return
    }
    // No end from FullCalendar: keep the old timed length; an all-day event dropped in the time grid gets 1 hour.
    const fallbackMs =
      !oldEvent.allDay && oldEvent.start && oldEvent.end ? oldEvent.end.getTime() - oldEvent.start.getTime() : 3600_000
    const endRaw = event.end ?? new Date(event.start.getTime() + fallbackMs)
    const start = roundToQuarterHour(event.start)
    const end = roundToQuarterHour(endRaw)
    const ok = await latest.current.onMove(source, start, end, false).catch(() => false)
    if (ok === false) info.revert()
  }, [])
  const handleEventDrop = useCallback((info: EventDropArg) => void commitMove(info), [commitMove])
  const handleEventResize = useCallback((info: EventResizeDoneArg) => void commitMove(info), [commitMove])

  // ---- "+N more" --------------------------------------------------------------------------------

  const [more, setMore] = useState<{
    date: Date
    position: { x: number; y: number }
    events: AgendaEvent[]
    colors: string[]
  } | null>(null)
  const closeMore = useCallback(() => setMore(null), [])
  const handleMoreLinkClick = useCallback((arg: MoreLinkArg) => {
    const mouse = arg.jsEvent as MouseEvent
    // `arg.date` is a UTC-midnight calendar date: rebuild it as the same local day.
    const day = new Date(arg.date.getUTCFullYear(), arg.date.getUTCMonth(), arg.date.getUTCDate())
    const segs = arg.allSegs.filter((seg) => sourceOf(seg))
    setMore({
      date: day,
      position: { x: mouse.clientX, y: mouse.clientY },
      events: segs.map((seg) => sourceOf(seg)!),
      colors: segs.map((seg) => seg.event.borderColor || seg.event.backgroundColor),
    })
    // Any truthy non-string short-circuits FullCalendar's own popover / zoom.
    return true as unknown as void
  }, [])
  const moreItems = useMemo(
    () =>
      (more?.events ?? []).map((ev, i) => ({
        id: ev.id,
        title: ev.busyOnly ? busyTitle : ev.title || t("agendaUntitled"),
        color: more?.colors[i] ?? "",
        onSelect: () => latest.current.onOpen(ev),
      })),
    [more, t, busyTitle]
  )
  const moreTitle = useMemo(
    () =>
      more
        ? new Intl.DateTimeFormat(INTL_LOCALE[language] ?? "en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
          }).format(more.date)
        : "",
    [more, language]
  )
  const moreLinkContent = useCallback((arg: MoreLinkContentArg) => t("agendaMore", { count: arg.num }), [t])

  // ---- Rendering --------------------------------------------------------------------------------

  const labels = useMemo(() => ({ newEvent: t("agendaNewEvent"), untitled: t("agendaUntitled"), badgeAgent: t("agendaBadgeAgent"), badgeLink: t("agendaBadgeLink") }), [t])
  const eventContent = useCallback((arg: EventContentArg) => renderGridEventContent(arg, labels), [labels])
  // Today's key; re-checked every minute so the header highlight moves at midnight.
  const [todayKey, setTodayKey] = useState(() => format(new Date(), "yyyy-MM-dd"))
  useEffect(() => {
    const id = setInterval(() => setTodayKey(format(new Date(), "yyyy-MM-dd")), 60_000)
    return () => clearInterval(id)
  }, [])
  const dayHeaderContent = useCallback(
    (arg: DayHeaderContentArg) => renderDayHeader(arg, { locale, weekdayToken, todayKey }),
    [locale, weekdayToken, todayKey]
  )
  const allDayContent = useCallback(
    () => <span className="text-body-10 text-neutral-400">{t("agendaAllDay")}</span>,
    [t]
  )
  const dayCellContent = useCallback(
    (arg: DayCellContentArg) => {
      if (arg.view.type !== "dayGridMonth") return null
      return (
        <div className="flex w-full items-center justify-between">
          <span className="fc-daygrid-day-number">{format(arg.date, "d")}</span>
          <button
            type="button"
            aria-label={t("agendaNewEvent")}
            ref={stopGridPointer}
            onClick={(e) => {
              e.stopPropagation()
              const start = new Date(arg.date.getFullYear(), arg.date.getMonth(), arg.date.getDate())
              latest.current.onCreate(start, new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1), true)
            }}
            className="flex size-6 items-center justify-center rounded text-neutral-400 opacity-0 transition-opacity hover:bg-neutral-10 focus-visible:opacity-100 group-hover/day:opacity-100"
          >
            <Add size={14} aria-hidden />
          </button>
        </div>
      )
    },
    [t]
  )
  const viewDidMount = useCallback((arg: ViewMountArg) => {
    if (arg.view.type !== "dayGridMonth") arg.view.calendar.scrollToTime(scrollTimeNear(new Date()))
  }, [])
  const isTimeGrid = view !== "month"

  return (
    <div className="calendar-week-grid h-full min-h-0">
      <FullCalendar
        ref={calendarRef}
        plugins={PLUGINS}
        views={VIEWS}
        locale={fcLocale}
        initialView={initial.view}
        initialDate={initial.date}
        scrollTime={initial.scrollTime}
        headerToolbar={false}
        height="100%"
        firstDay={FIRST_DAY}
        events={calendarEvents}
        editable
        selectable={isTimeGrid}
        selectMirror={isTimeGrid}
        selectMinDistance={8}
        selectAllow={selectAllow}
        select={handleSelect}
        unselectAuto
        dragScroll
        eventDrop={handleEventDrop}
        eventResize={handleEventResize}
        eventClick={handleEventClick}
        dateClick={handleDateClick}
        moreLinkClick={handleMoreLinkClick}
        moreLinkContent={moreLinkContent}
        slotMinTime="00:00:00"
        slotMaxTime="24:00:00"
        slotDuration="00:15:00"
        slotLabelInterval="01:00:00"
        slotLabelFormat={timeFormat}
        eventTimeFormat={timeFormat}
        businessHours={BUSINESS_HOURS}
        nowIndicator
        allDaySlot
        allDayContent={allDayContent}
        dayHeaderContent={dayHeaderContent}
        dayCellContent={dayCellContent}
        dayCellClassNames="group/day"
        eventContent={eventContent}
        eventDisplay="block"
        viewDidMount={viewDidMount}
      />

      {hint && (
        <div
          className="pointer-events-none fixed z-50 rounded-md bg-neutral-900 px-3 py-2 text-body-14 text-white shadow-lg"
          style={{ left: hint.x + 10, top: hint.y - 40 }}
        >
          {t("agendaDoubleClickHint")}
        </div>
      )}

      <MoreEventsList
        open={Boolean(more)}
        isMobile={isMobile}
        title={moreTitle}
        position={more?.position ?? null}
        items={moreItems}
        onClose={closeMore}
      />
    </div>
  )
}

export const CalendarWeekGrid = memo(CalendarWeekGridImpl)
