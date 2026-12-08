"use client"

import { cn } from "@/lib/utils"
import { allDayOn, eventEnd, eventStart, layoutDay, sameDay, startOfDay, timedOn, toTimeInput, visibleDays } from "lib/attende/calendar/model"
import type { AgendaEvent, AgendaView } from "lib/attende/calendar/types"
import { type AgendaT, useAgendaT } from "./useAgendaT"

type Props = {
  events: AgendaEvent[]
  view: AgendaView
  anchor: Date
  onEventClick: (event: AgendaEvent) => void
  /** An empty slot was clicked: the start of that hour (day cells in the month view: 09:00). */
  onSlotClick: (start: Date) => void
  /** "+N more" in the month view: open that day. */
  onDayOpen?: (day: Date) => void
}

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const HOUR_PX = 44

const locale = (language: string) => (language === "portuguese" ? "pt-BR" : language === "spanish" ? "es" : "en")

function Badge({ event, t }: { event: AgendaEvent; t: AgendaT }) {
  if (event.origin === "team") return null
  return <span className="ml-1 rounded bg-neutral-100 px-1 text-[10px] font-semibold uppercase text-neutral-600">{event.origin === "agent" ? t("agendaBadgeAgent") : t("agendaBadgeLink")}</span>
}

/** One event. A redacted (busy-only) event is grey, labelled "Busy" and is not a button: there is nothing to open. */
function EventChip({ event, t, onClick, compact, style }: { event: AgendaEvent; t: AgendaT; onClick: (e: AgendaEvent) => void; compact?: boolean; style?: React.CSSProperties }) {
  const base = cn("block w-full overflow-hidden rounded-md px-1.5 text-left text-body-12 leading-tight", compact ? "py-0.5" : "py-1")
  if (event.busyOnly) {
    return (
      <div style={style} className={cn(base, "cursor-default bg-neutral-100 text-neutral-500")}>
        {t("agendaBusy")}
      </div>
    )
  }
  return (
    <button type="button" style={style} onClick={() => onClick(event)} className={cn(base, "bg-primary-lightest text-primary-darkest hover:bg-primary-lighter focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary")}>
      {!event.allDay && <span className="mr-1 tabular-nums">{toTimeInput(eventStart(event))}</span>}
      <span className="font-medium">{event.title}</span>
      <Badge event={event} t={t} />
    </button>
  )
}

function AllDayStrip({ days, events, t, onEventClick }: { days: Date[]; events: AgendaEvent[]; t: AgendaT; onEventClick: Props["onEventClick"] }) {
  return (
    <section role="region" aria-label={t("agendaAllDay")} className="grid border-b border-neutral-border" style={{ gridTemplateColumns: `3rem repeat(${days.length}, minmax(0, 1fr))` }}>
      <div className="p-1 text-body-12 text-neutral-500">{t("agendaAllDay")}</div>
      {days.map((day) => (
        <div key={day.toISOString()} className="flex min-h-8 flex-col gap-0.5 border-l border-neutral-border p-0.5">
          {allDayOn(events, day).map((e) => (
            <EventChip key={e.id} event={e} t={t} onClick={onEventClick} compact />
          ))}
        </div>
      ))}
    </section>
  )
}

function TimeGrid({ days, events, t, language, onEventClick, onSlotClick }: Props & { days: Date[]; t: AgendaT; language: string }) {
  const dayFmt = new Intl.DateTimeFormat(locale(language), { weekday: "short", day: "numeric" })
  const when = new Intl.DateTimeFormat(locale(language), { weekday: "short", month: "short", day: "numeric" })
  const cols = { gridTemplateColumns: `3rem repeat(${days.length}, minmax(0, 1fr))` }
  const today = new Date()
  return (
    <div className="overflow-hidden rounded-xl border border-neutral-border bg-white">
      <div className="grid border-b border-neutral-border" style={cols}>
        <div />
        {days.map((day) => (
          <div key={day.toISOString()} className={cn("border-l border-neutral-border p-2 text-center text-body-13 font-medium text-neutral-700", sameDay(day, today) && "text-primary-dark")}>
            {dayFmt.format(day)}
          </div>
        ))}
      </div>
      <AllDayStrip days={days} events={events} t={t} onEventClick={onEventClick} />
      <div className="max-h-[640px] overflow-y-auto">
        <div className="grid" style={cols}>
          <div>
            {HOURS.map((h) => (
              <div key={h} style={{ height: HOUR_PX }} className="pr-1 text-right text-body-12 text-neutral-400">
                {String(h).padStart(2, "0")}:00
              </div>
            ))}
          </div>
          {days.map((day) => (
            <div key={day.toISOString()} className="relative border-l border-neutral-border">
              {HOURS.map((h) => {
                const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h)
                return (
                  <button
                    key={h}
                    type="button"
                    style={{ height: HOUR_PX }}
                    aria-label={t("agendaCreateAt", { when: `${when.format(day)} ${String(h).padStart(2, "0")}:00` })}
                    onClick={() => onSlotClick(start)}
                    className="block w-full border-b border-neutral-border/60 hover:bg-neutral-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  />
                )
              })}
              {layoutDay(events, day).map(({ event: e, top, height, col, cols }) => (
                // Overlapping events share the column side by side: each takes 1/cols of the width.
                <EventChip
                  key={e.id}
                  event={e}
                  t={t}
                  onClick={onEventClick}
                  compact
                  style={{ position: "absolute", top: `${top}%`, height: `${height}%`, left: `calc(${(col * 100) / cols}% + 2px)`, width: `calc(${100 / cols}% - 4px)` }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function MonthGrid({ days, events, anchor, t, language, onEventClick, onSlotClick, onDayOpen }: Props & { days: Date[]; t: AgendaT; language: string }) {
  const head = days.slice(0, 7).map((d) => new Intl.DateTimeFormat(locale(language), { weekday: "short" }).format(d))
  const today = new Date()
  return (
    <div className="overflow-hidden rounded-xl border border-neutral-border bg-white">
      <div className="grid grid-cols-7 border-b border-neutral-border">
        {head.map((h) => (
          <div key={h} className="p-2 text-center text-body-12 font-medium text-neutral-500">
            {h}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const all = [...allDayOn(events, day), ...timedOn(events, day)]
          return (
            <div key={day.toISOString()} className={cn("flex min-h-24 flex-col gap-0.5 border-b border-l border-neutral-border p-1", day.getMonth() !== anchor.getMonth() && "bg-neutral-10")}>
              <button
                type="button"
                aria-label={t("agendaCreateAt", { when: new Intl.DateTimeFormat(locale(language), { dateStyle: "medium" }).format(day) })}
                onClick={() => onSlotClick(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9))}
                className={cn("self-start rounded px-1 text-body-12 font-medium hover:bg-neutral-10", sameDay(day, today) ? "bg-primary-dark text-white" : "text-neutral-600")}
              >
                {day.getDate()}
              </button>
              {all.slice(0, 3).map((e) => (
                <EventChip key={e.id} event={e} t={t} onClick={onEventClick} compact />
              ))}
              {all.length > 3 && (
                <button type="button" onClick={() => onDayOpen?.(day)} className="self-start px-1 text-body-12 text-neutral-500 underline hover:text-neutral-900">
                  {t("agendaMore", { count: all.length - 3 })}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Below 768px: the day as a list, all-day events first. */
function DayList({ anchor, events, t, onEventClick, onSlotClick }: Props & { t: AgendaT }) {
  const day = startOfDay(anchor)
  const allDay = allDayOn(events, day)
  const timed = timedOn(events, day)
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-neutral-border bg-white p-3">
      <AllDayStrip days={[day]} events={events} t={t} onEventClick={onEventClick} />
      {allDay.length + timed.length === 0 && <p className="text-body-14 text-neutral-500">{t("agendaNoEvents")}</p>}
      <ul className="flex flex-col gap-1.5">
        {timed.map((e) => (
          <li key={e.id} className="flex items-start gap-2">
            <span className="w-24 shrink-0 pt-1 text-body-12 tabular-nums text-neutral-500">
              {toTimeInput(eventStart(e))}–{toTimeInput(eventEnd(e))}
            </span>
            <EventChip event={e} t={t} onClick={onEventClick} />
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onSlotClick(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9))} className="self-start text-body-14 font-medium text-primary-dark underline">
        {t("agendaNewEvent")}
      </button>
    </div>
  )
}

/** Week (default), month, and the day list (small screens). Plain CSS grid, no calendar dependency. */
export function CalendarGrid(props: Props) {
  const { t, language } = useAgendaT()
  const days = visibleDays(props.view, props.anchor)
  if (props.view === "day") return <DayList {...props} t={t} />
  if (props.view === "month") return <MonthGrid {...props} days={days} t={t} language={language} />
  return <TimeGrid {...props} days={days} t={t} language={language} />
}
