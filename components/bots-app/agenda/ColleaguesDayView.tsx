"use client"

import { Bot, Link2, X } from "lucide-react"
import { type CSSProperties, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { colleagueColor } from "lib/attende/calendar/colleagueColors"
import { dayHourRange, layoutDayColumn } from "lib/attende/calendar/colleaguesDay"
import { type BusyInterval, commonFreeWindows } from "lib/attende/calendar/commonFreeSlots"
import { addDays, startOfDay } from "lib/attende/calendar/model"
import { toCalendarEvents } from "lib/attende/calendar/toCalendarEvents"
import type { AgendaEvent, CalendarMember } from "lib/attende/calendar/types"
import { PersonAvatar } from "./panel/PersonAvatar"
import { useAgendaT } from "./useAgendaT"

/** 56 px per hour, 08:00–18:00 (widened when a block falls outside). */
const HOUR_PX = 56
const RULER_PX = 56
const COLUMN_MIN_PX = 140
const DAY_FROM_HOUR = 8
const DAY_TO_HOUR = 18
const FREE_MIN_MINUTES = 30
const FREE_FROM = "08:00"
const FREE_TO = "18:00"
/** A click on a free band prefills up to an hour from the window's start. */
const SCHEDULE_MINUTES = 60

/** "Free for everyone" band: dashed green outline, light tint, dark green pill. */
const FREE_BAND: CSSProperties = {
  borderColor: "#45AD7E",
  ["--free-band-bg" as string]: "rgba(69,173,126,.10)",
  ["--free-band-hover" as string]: "rgba(69,173,126,.18)",
}
const FREE_PILL: CSSProperties = { backgroundColor: "#29684C", left: RULER_PX + 8, right: 8 }

/** Outside 08:00–18:00: a light tint that keeps the hour lines visible. */
const OUT_OF_HOURS_BG = "rgb(96 94 112 / 0.07)"

const BUSY_HATCH: CSSProperties = {
  borderStyle: "dashed",
  borderLeftStyle: "solid",
  backgroundImage: "repeating-linear-gradient(45deg, transparent 0 5px, rgb(255 255 255 / 0.65) 5px 8px)",
}

function originBadge(event: AgendaEvent, t: ReturnType<typeof useAgendaT>["t"]) {
  if (event.origin !== "agent" && event.origin !== "booking_page") return null
  const label = event.origin === "agent" ? t("agendaBadgeAgent") : t("agendaBadgeLink")
  const Glyph = event.origin === "agent" ? Bot : Link2
  return (
    <Glyph size={11} className="ml-1 inline shrink-0" role="img" aria-label={label} data-testid="origin-badge">
      <title>{label}</title>
    </Glyph>
  )
}

export type ColleaguesDayPerson = CalendarMember & { me: boolean }

export type ColleaguesDayViewProps = {
  /** The calendar's day (local). */
  date: Date
  /** The columns, in order: me first, then the shown people. */
  people: ColleaguesDayPerson[]
  /**
   * Everyone's events in the loaded range; each goes in the column of its owner and of every member
   * (`memberIds`). One with none of them in a column is mine (loaded through my id): my column.
   */
  events: AgendaEvent[]
  onOpen: (event: AgendaEvent) => void
  /** A free-for-everyone band: a new event there with the other people as members. */
  onCreate: (start: Date, end: Date, memberIds: string[]) => void
  onHidePerson: (userId: string) => void
}

type Block = { id: string; title: string; start: Date; end: Date; busy: boolean; event: AgendaEvent; colors: CSSProperties }
type Column = ColleaguesDayPerson & {
  color: string
  allDay: Block[]
  timed: (Block & { startMin: number; endMin: number })[]
  busy: BusyInterval[]
}

/** Wall-clock minutes of the day (so a DST day lines up with the hour labels). */
const wallMinutes = (d: Date) => d.getHours() * 60 + d.getMinutes()

/** The current time, refreshed every minute while mounted. */
function useMinuteNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}

const INTL_LOCALE = { english: "en-US", portuguese: "pt-BR", spanish: "es" } as Record<string, string>

/**
 * Side-by-side day view: my agenda and each shown person in their own column, for the calendar's
 * day. Blocks open the same event dialog as the grid; green bands mark the windows free for
 * everyone (08–18, ≥ 30 min) and open a new event with those people.
 */
function ColleaguesDayViewImpl({ date, people, events, onOpen, onCreate, onHidePerson }: ColleaguesDayViewProps) {
  const { t, language } = useAgendaT()
  const locale = INTL_LOCALE[language] ?? "en-US"
  const zone = useMemo(browserZone, [])

  const y = date.getFullYear()
  const m = date.getMonth()
  const d = date.getDate()
  const { midnight, nextMidnight } = useMemo(() => {
    const start = startOfDay(new Date(y, m, d))
    return { midnight: start, nextMidnight: addDays(start, 1) }
  }, [y, m, d])

  const formats = useMemo(() => {
    const time = { hour: "2-digit", minute: "2-digit" } as const
    return { time: new Intl.DateTimeFormat(locale, time) }
  }, [locale])

  const busyTitle = t("agendaBusy")
  const untitled = t("agendaUntitled")
  const columns: Column[] = useMemo(() => {
    const columnIds = new Set(people.map((p) => p.id))
    const meId = people.find((p) => p.me)?.id
    const byPerson = new Map<string, AgendaEvent[]>()
    const place = (id: string, event: AgendaEvent) => byPerson.set(id, [...(byPerson.get(id) ?? []), event])
    for (const event of events) {
      const ids = [...new Set([event.ownerId, ...(event.memberIds ?? [])])].filter((id) => columnIds.has(id))
      if (ids.length > 0) ids.forEach((id) => place(id, event))
      else if (meId) place(meId, event)
    }
    return people.map((person) => {
      const allDay: Block[] = []
      const timed: Column["timed"] = []
      const busy: BusyInterval[] = []
      for (const input of toCalendarEvents(byPerson.get(person.id) ?? [], { busyTitle })) {
        const event = (input.extendedProps as { event: AgendaEvent }).event
        const start = input.start as Date
        const end = input.end as Date
        const block: Block = {
          id: event.id,
          title: event.busyOnly ? busyTitle : event.title || untitled,
          start,
          end,
          busy: event.busyOnly,
          event,
          colors: { backgroundColor: input.backgroundColor, borderColor: input.borderColor, color: input.textColor },
        }
        if (end <= midnight || start >= nextMidnight) continue
        // All-day markers don't block time.
        if (event.allDay) {
          allDay.push(block)
          continue
        }
        const startMin = start <= midnight ? 0 : wallMinutes(start)
        const endMin = end >= nextMidnight ? 24 * 60 : Math.max(startMin, wallMinutes(end))
        timed.push({ ...block, startMin, endMin })
        busy.push({ start, end })
      }
      return { ...person, color: colleagueColor(person.id), allDay, timed, busy }
    })
  }, [events, people, midnight, nextMidnight, busyTitle, untitled])

  const { fromHour, toHour } = useMemo(() => dayHourRange(columns.flatMap((c) => c.timed), DAY_FROM_HOUR, DAY_TO_HOUR), [columns])
  const bodyHeight = (toHour - fromHour) * HOUR_PX
  const layouts = useMemo(
    () =>
      columns.map((column) =>
        layoutDayColumn(
          column.timed.map((b) => ({ id: b.id, startMin: b.startMin, endMin: b.endMin })),
          { fromMin: fromHour * 60, pxPerHour: HOUR_PX }
        )
      ),
    [columns, fromHour]
  )
  const hasAllDay = columns.some((c) => c.allDay.length > 0)

  // ---- Free for everyone (never before now: today starts from the current time) ------------------

  const nowMs = useMinuteNow()
  const freeWindows = useMemo(() => {
    if (columns.length < 2) return []
    const busyByUser = Object.fromEntries(columns.map((c) => [c.id, c.busy]))
    return commonFreeWindows(
      busyByUser,
      columns.map((c) => c.id),
      midnight,
      zone,
      FREE_MIN_MINUTES,
      FREE_FROM,
      FREE_TO,
      new Date(nowMs)
    )
  }, [columns, midnight, zone, nowMs])

  const scheduleWindow = (window: { start: Date; end: Date }) => {
    const end = new Date(Math.min(window.end.getTime(), window.start.getTime() + SCHEDULE_MINUTES * 60000))
    onCreate(
      window.start,
      end,
      columns.filter((c) => !c.me).map((c) => c.id)
    )
  }

  /** Shaded spans outside 08–18, in minutes from midnight, clipped to the body. */
  const outOfHours = [
    { from: fromHour * 60, to: DAY_FROM_HOUR * 60 },
    { from: DAY_TO_HOUR * 60, to: toHour * 60 },
  ].filter((span) => span.to > span.from)

  // Open at 08:00 even when the column starts earlier.
  const scrollRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = Math.max(0, (DAY_FROM_HOUR - fromHour) * HOUR_PX)
    // Only when the day changes, not on every refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, m, d])

  const gridTemplateColumns = `${RULER_PX}px repeat(${columns.length}, minmax(${COLUMN_MIN_PX}px, 1fr))`
  const hours = Array.from({ length: toHour - fromHour }, (_, i) => fromHour + i)
  const bodyRow = hasAllDay ? 3 : 2
  const isPast = nextMidnight.getTime() <= nowMs

  return (
    <div className="flex h-full min-h-0 flex-col bg-white" data-testid="colleagues-day-view">
      {freeWindows.length === 0 && !isPast && (
        <p className="border-b border-neutral-border px-3 py-1.5 text-body-12 text-neutral-500">{t("agendaByPersonNoFree")}</p>
      )}
      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-auto overscroll-contain">
        <div className="grid" style={{ gridTemplateColumns, minWidth: RULER_PX + columns.length * COLUMN_MIN_PX }}>
          {/* Header row (sticky top); the corner is sticky on both axes. */}
          <div className="sticky left-0 top-0 z-40 border-b border-r border-neutral-border bg-white" />
          {columns.map((column) => (
            <ColumnHeader key={column.id} column={column} onHide={() => onHidePerson(column.id)} />
          ))}

          {hasAllDay && (
            <>
              <div className="sticky left-0 z-[25] flex items-start justify-end border-b border-r border-neutral-border bg-white p-1 text-body-10 text-neutral-400">
                {t("agendaAllDay")}
              </div>
              {columns.map((column) => (
                <div key={column.id} className="flex min-w-0 flex-col gap-0.5 border-b border-r border-neutral-border p-0.5">
                  {column.allDay.map((block) => (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => onOpen(block.event)}
                      className="truncate rounded border px-1.5 py-0.5 text-left text-body-11 font-medium"
                      style={{ ...block.colors, ...(block.busy && BUSY_HATCH) }}
                    >
                      {block.title}
                      {originBadge(block.event, t)}
                    </button>
                  ))}
                </div>
              ))}
            </>
          )}

          {/* Body: time ruler (sticky left), one column per person, free bands across them. */}
          <div className="sticky left-0 z-[25] border-r border-neutral-border bg-white" style={{ height: bodyHeight, gridRow: bodyRow, gridColumn: 1 }}>
            {hours.map((hour) => (
              <span
                key={hour}
                className="absolute right-1.5 -translate-y-1/2 text-body-10 text-neutral-400 first:translate-y-0.5"
                style={{ top: (hour - fromHour) * HOUR_PX }}
              >
                {formats.time.format(new Date(2000, 0, 1, hour))}
              </span>
            ))}
          </div>

          {columns.map((column, i) => {
            const layout = layouts[i] ?? []
            return (
              <div
                key={column.id}
                role="group"
                aria-label={column.me ? t("agendaByPersonMyAgenda") : t("agendaByPersonColumn", { name: column.name })}
                className="relative border-r border-neutral-border"
                style={{
                  gridRow: bodyRow,
                  gridColumn: i + 2,
                  height: bodyHeight,
                  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR_PX - 1}px, #ECECF1 ${HOUR_PX - 1}px ${HOUR_PX}px)`,
                }}
              >
                {outOfHours.map((span) => (
                  <div
                    key={span.from}
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0"
                    style={{
                      top: (span.from - fromHour * 60) * (HOUR_PX / 60),
                      height: (span.to - span.from) * (HOUR_PX / 60),
                      backgroundColor: OUT_OF_HOURS_BG,
                    }}
                  />
                ))}
                {column.timed.map((block, j) => {
                  const place = layout[j]
                  if (!place) return null
                  const time = `${formats.time.format(block.start)}–${formats.time.format(block.end)}`
                  return (
                    <button
                      key={block.id}
                      type="button"
                      title={`${block.title} · ${time}`}
                      aria-label={`${block.title}, ${time}`}
                      onClick={() => onOpen(block.event)}
                      className="absolute z-10 flex flex-col overflow-hidden rounded border border-l-[3px] px-1.5 py-0.5 text-left text-body-11 leading-tight"
                      style={{
                        top: place.top,
                        height: place.height,
                        left: `calc(${place.left}% + 2px)`,
                        width: `calc(${place.width}% - 4px)`,
                        ...block.colors,
                        ...(block.busy && BUSY_HATCH),
                      }}
                    >
                      <span className="flex min-w-0 items-center gap-1">
                        <span className="truncate font-semibold">{block.title}</span>
                        {originBadge(block.event, t)}
                      </span>
                      {place.height >= 32 && <span className="truncate opacity-80">{time}</span>}
                    </button>
                  )
                })}
              </div>
            )
          })}

          {/* "Free for everyone": the whole band (across every column) opens a new event there. It
              sits under the blocks (nobody is busy inside it); the pill sticks inside the visible
              part of the band when the columns scroll sideways. */}
          <div className="pointer-events-none relative z-[5]" style={{ gridRow: bodyRow, gridColumn: "2 / -1", height: bodyHeight }}>
            {freeWindows.map((window) => {
              const top = (wallMinutes(window.start) - fromHour * 60) * (HOUR_PX / 60)
              const height = (wallMinutes(window.end) - wallMinutes(window.start)) * (HOUR_PX / 60)
              const range = `${formats.time.format(window.start)}–${formats.time.format(window.end)}`
              return (
                <button
                  key={window.start.toISOString()}
                  type="button"
                  aria-label={t("agendaByPersonFreeAria", { range })}
                  onClick={() => scheduleWindow(window)}
                  className="pointer-events-auto absolute inset-x-0.5 flex items-center justify-center rounded-md border-2 border-dashed bg-[var(--free-band-bg)] transition-colors hover:bg-[var(--free-band-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  style={{ ...FREE_BAND, top, height: Math.max(height, 26) }}
                >
                  <span
                    className="sticky flex h-6 max-w-[calc(100%-16px)] items-center gap-1.5 truncate rounded-full px-2.5 text-body-11 font-semibold text-white"
                    style={FREE_PILL}
                  >
                    <span>{t("agendaByPersonFree")}</span>
                    <span aria-hidden>·</span>
                    <span>{range}</span>
                    <span aria-hidden>·</span>
                    <span>{t("agendaByPersonScheduleHere")}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function ColumnHeader({ column, onHide }: { column: Column; onHide: () => void }) {
  const { t } = useAgendaT()
  const name = column.me ? t("agendaPeopleMe") : column.name || column.email
  return (
    <div
      className="sticky top-0 z-30 flex min-w-0 items-center gap-2 border-b border-r border-t-[3px] border-neutral-border bg-white px-2 py-1.5"
      style={{ borderTopColor: column.color }}
    >
      <PersonAvatar person={column} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body-13 font-semibold text-neutral-900" title={column.name}>
          {name}
        </span>
        {column.me && <span className="truncate text-body-11 text-neutral-400">{t("agendaByPersonMyAgenda")}</span>}
      </span>
      {!column.me && (
        <button
          type="button"
          aria-label={t("agendaByPersonHide", { name: column.name || column.email })}
          onClick={onHide}
          className="flex size-7 shrink-0 items-center justify-center rounded text-neutral-400 hover:bg-neutral-10 hover:text-neutral-700"
        >
          <X size={14} aria-hidden />
        </button>
      )}
    </div>
  )
}

export const ColleaguesDayView = memo(ColleaguesDayViewImpl)
