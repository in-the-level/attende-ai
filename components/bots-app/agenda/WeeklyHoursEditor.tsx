"use client"

import type { AgendaBookingPage } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { actionClass } from "../ui/actionStyles"
import type { AgendaT } from "./useAgendaT"

export type Availability = AgendaBookingPage["availability"]

const MAX_WINDOWS = 12
/** Monday first; the API numbers days 0 (Sunday) to 6. */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]
const DEFAULT_WINDOW = { start: "09:00", end: "17:00" }
export const DEFAULT_AVAILABILITY: Availability = [1, 2, 3, 4, 5].map((day) => ({ day, windows: [{ ...DEFAULT_WINDOW }] }))

const INPUT = "h-9 rounded-lg border border-neutral-100 bg-white px-2 text-body-14 text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
const dayKey = (day: number) => `agendaHoursDay${day}` as AgendaTranslationKey

export type HoursError = { key: "agendaHoursOrder" | "agendaHoursOverlap" | "agendaHoursNone"; day?: number }

/** Each window must end after it starts, and windows of one day must not overlap (touching is fine). */
export function hoursError(value: Availability): HoursError | null {
  const open = value.filter((d) => d.windows.length > 0)
  if (open.length === 0) return { key: "agendaHoursNone" }
  for (const d of open) {
    if (d.windows.some((w) => !w.start || !w.end || w.end <= w.start)) return { key: "agendaHoursOrder", day: d.day }
    const sorted = [...d.windows].sort((a, b) => a.start.localeCompare(b.start))
    for (let i = 1; i < sorted.length; i++) if (sorted[i]!.start < sorted[i - 1]!.end) return { key: "agendaHoursOverlap", day: d.day }
  }
  return null
}

type Props = { value: Availability; onChange: (next: Availability) => void; t: AgendaT; showError?: boolean }

export function WeeklyHoursEditor({ value, onChange, t, showError = false }: Props) {
  const windowsOf = (day: number) => value.find((d) => d.day === day)?.windows ?? []
  const set = (day: number, windows: { start: string; end: string }[]) => {
    const rest = value.filter((d) => d.day !== day)
    onChange(windows.length ? [...rest, { day, windows }] : rest)
  }
  const error = showError ? hoursError(value) : null
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-body-13 font-medium text-neutral-700">{t("agendaHoursLabel")}</legend>
      {DAY_ORDER.map((day) => {
        const windows = windowsOf(day)
        const name = t(dayKey(day))
        return (
          <div key={day} className="flex flex-wrap items-start gap-x-3 gap-y-1">
            <label className="flex h-9 w-28 items-center gap-2 text-body-14 text-neutral-800">
              <input type="checkbox" checked={windows.length > 0} onChange={(e) => set(day, e.target.checked ? [{ ...DEFAULT_WINDOW }] : [])} />
              {name}
            </label>
            {windows.length === 0 ? (
              <span className="flex h-9 items-center text-body-13 text-neutral-500">{t("agendaHoursUnavailable")}</span>
            ) : (
              <div className="flex flex-col gap-1.5">
                {windows.map((w, i) => (
                  // Windows have no id; the position is their identity while editing.
                  // eslint-disable-next-line react/no-array-index-key
                  <div key={i} className="flex items-center gap-2">
                    <input type="time" aria-label={t("agendaHoursFrom", { day: name })} value={w.start} onChange={(e) => set(day, windows.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} className={INPUT} />
                    <span aria-hidden>–</span>
                    <input type="time" aria-label={t("agendaHoursTo", { day: name })} value={w.end} onChange={(e) => set(day, windows.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} className={INPUT} />
                    <button type="button" aria-label={`${t("agendaHoursRemoveWindow")} (${name})`} onClick={() => set(day, windows.filter((_, j) => j !== i))} className={actionClass({ variant: "ghost", size: "sm" })}>
                      ×
                    </button>
                  </div>
                ))}
                {windows.length < MAX_WINDOWS && (
                  <button
                    type="button"
                    aria-label={`${t("agendaHoursAddWindow")} (${name})`}
                    onClick={() => set(day, [...windows, { start: windows[windows.length - 1]?.end && windows[windows.length - 1]!.end < "23:00" ? windows[windows.length - 1]!.end : "18:00", end: "23:00" }])}
                    className={actionClass({ variant: "ghost", size: "sm", className: "self-start" })}
                  >
                    + {t("agendaHoursAddWindow")}
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
      {error && (
        <p role="alert" className="text-body-13 text-error-dark">
          {t(error.key, { day: error.day === undefined ? "" : t(dayKey(error.day)) })}
        </p>
      )}
    </fieldset>
  )
}
