"use client"

import { Copy, Trash } from "iconsax-react"
import { ChevronDown, Plus } from "lucide-react"
import { useMemo, useRef } from "react"
import { Switch } from "components/ui/switch"
import { cn } from "@/lib/utils"
import {
  type Availability,
  copyWindowsToWorkingDays,
  DEFAULT_WINDOW,
  dayWindows,
  endChoices,
  type HoursWindow,
  nextWindowAfter,
  normalizeSchedule,
  type ScheduleDayProblem,
  scheduleProblems,
  startChoices,
  weekdayOrder,
  withDayWindows,
  withWindowEnd,
  withWindowStart,
} from "lib/attende/calendar/workingHours"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import type { Language } from "lib/i18n/translations/profile"
import { formatTime } from "../event/time"
import type { AgendaT } from "../useAgendaT"

export const SCHEDULE_PROBLEM_KEYS: Record<ScheduleDayProblem | "none", AgendaTranslationKey> = {
  overlap: "agendaHoursOverlap",
  order: "agendaHoursOrder",
  format: "agendaHoursFormat",
  tooMany: "agendaHoursTooMany",
  none: "agendaHoursNone",
}

export const dayName = (t: AgendaT, day: number) => t(`agendaHoursDay${day}` as AgendaTranslationKey)

const ICON_BUTTON =
  "flex size-8 shrink-0 items-center justify-center rounded text-neutral-500 transition-colors hover:bg-neutral-10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"

type Props = {
  /** One entry per open day; days left out (or without windows) are unavailable. */
  value: Availability
  /**
   * Every edit, as a normalized schedule. Edits made here cannot create overlaps or reversed windows;
   * a schedule that came in broken stays flagged inline until fixed.
   */
  onChange: (value: Availability) => void
  t: AgendaT
  language: Language
  /** First day of the list (0 = Sunday). Monday by default, like the calendar. */
  weekStart?: number
}

/**
 * Weekly hours: per weekday a switch (open or not) and one or more time windows, each picked from
 * 15-minute choices that keep it after its start and clear of the day's other windows.
 */
export function WeeklyAvailabilityEditor({ value, onChange, t, language, weekStart = 1 }: Props) {
  const schedule = useMemo(() => normalizeSchedule(value), [value])
  const problems = useMemo(() => scheduleProblems(schedule), [schedule])
  // Windows of days switched off, so switching back on restores them.
  const offWindows = useRef(new Map<number, HoursWindow[]>())

  const workingDays = schedule.length
  const setDay = (day: number, windows: HoursWindow[]) => onChange(withDayWindows(schedule, day, windows))

  const toggleDay = (day: number, on: boolean) => {
    if (on) {
      const restored = offWindows.current.get(day)
      setDay(day, restored?.length ? restored : [{ ...DEFAULT_WINDOW }])
    } else {
      offWindows.current.set(day, dayWindows(schedule, day))
      setDay(day, [])
    }
  }

  return (
    <div className="flex w-full min-w-0 flex-col divide-y divide-neutral-10">
      {weekdayOrder(weekStart).map((day) => {
        const windows = dayWindows(schedule, day)
        const on = windows.length > 0
        const label = dayName(t, day)
        const problem = problems[day]
        const next = nextWindowAfter(windows)
        const canCopy = on && !problem && workingDays > 1

        return (
          <div key={day} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 py-2.5 sm:grid-cols-[8.5rem_minmax(0,1fr)_auto]">
            <div className="col-start-1 row-start-1 flex h-8 min-w-0 items-center gap-2.5">
              <Switch size="sm" checked={on} onCheckedChange={(checked) => toggleDay(day, checked)} aria-label={t("agendaHoursDayToggle", { day: label })} />
              <span className={cn("truncate text-body-13 font-semibold capitalize", on ? "text-neutral-800" : "text-neutral-500")}>{label}</span>
            </div>

            <div className={cn("col-span-2 row-start-2 flex min-w-0 flex-col gap-2 sm:col-span-1 sm:col-start-2 sm:row-start-1", !on && !problem && "hidden sm:flex")}>
              {on ? (
                windows.map((window, index) => (
                  // Windows have no id; the position is their identity while editing.
                  // eslint-disable-next-line react/no-array-index-key
                  <div key={index} className="flex min-w-0 items-center gap-2">
                    <ClockSelect
                      label={t("agendaHoursFrom", { day: label })}
                      value={window.start}
                      options={startChoices(windows, index)}
                      language={language}
                      invalid={Boolean(problem)}
                      onChange={(start) => setDay(day, withWindowStart(windows, index, start))}
                    />
                    <span className="shrink-0 text-body-12 text-neutral-500" aria-hidden>
                      –
                    </span>
                    <ClockSelect
                      label={t("agendaHoursTo", { day: label })}
                      value={window.end}
                      options={endChoices(windows, index)}
                      language={language}
                      invalid={Boolean(problem)}
                      onChange={(end) => setDay(day, withWindowEnd(windows, index, end))}
                    />
                    <button
                      type="button"
                      aria-label={`${t("agendaHoursRemoveWindow")} (${label})`}
                      title={t("agendaHoursRemoveWindow")}
                      onClick={() => setDay(day, windows.filter((_, i) => i !== index))}
                      className={cn(ICON_BUTTON, "hover:text-error-dark")}
                    >
                      <Trash size={16} aria-hidden />
                    </button>
                  </div>
                ))
              ) : (
                <span className="hidden h-8 items-center text-body-13 text-neutral-500 sm:flex">{t("agendaHoursUnavailable")}</span>
              )}
              {problem && (
                <p role="alert" className="text-body-12 text-error-dark">
                  {t(SCHEDULE_PROBLEM_KEYS[problem], { day: label })}
                </p>
              )}
            </div>

            <div className="col-start-2 row-start-1 flex h-8 shrink-0 items-center gap-1 sm:col-start-3">
              {on ? (
                <>
                  <button
                    type="button"
                    aria-label={`${t("agendaHoursAddWindow")} (${label})`}
                    title={next ? t("agendaHoursAddWindow") : t("agendaHoursTooMany", { day: label })}
                    disabled={!next || Boolean(problem)}
                    onClick={() => next && setDay(day, [...windows, next])}
                    className={ICON_BUTTON}
                  >
                    <Plus size={16} aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`${t("agendaHoursCopyToOpenDays")} (${label})`}
                    title={t("agendaHoursCopyToOpenDays")}
                    disabled={!canCopy}
                    onClick={() => onChange(copyWindowsToWorkingDays(schedule, day))}
                    className={ICON_BUTTON}
                  >
                    <Copy size={16} aria-hidden />
                  </button>
                </>
              ) : (
                <span className="text-body-13 text-neutral-500 sm:hidden">{t("agendaHoursUnavailable")}</span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ClockSelect({
  label,
  value,
  options,
  language,
  invalid,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  language: Language
  invalid: boolean
  onChange: (value: string) => void
}) {
  return (
    <span className={cn("relative min-w-0 shrink", language === "english" ? "w-[108px]" : "w-[88px]")}>
      <select
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        onChange={(e) => e.target.value && e.target.value !== value && onChange(e.target.value)}
        className={cn(
          "h-8 w-full appearance-none rounded border bg-white pl-2.5 pr-6 text-body-13 tabular-nums text-neutral-900 outline-none focus:border-primary",
          invalid ? "border-error-dark" : "border-neutral-50 hover:border-neutral-100"
        )}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {formatTime(option, language)}
          </option>
        ))}
      </select>
      <ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden />
    </span>
  )
}
