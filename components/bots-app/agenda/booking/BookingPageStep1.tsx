"use client"

import { Clock, Global, Timer } from "iconsax-react"
import { ChevronDown } from "lucide-react"
import { type ReactNode, useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import { hoursError } from "lib/attende/calendar/workingHours"
import { useAgendaT } from "../useAgendaT"
import { COMPACT_INPUT_CLASS } from "./BookingIntegerInput"
import { BookingSettingsSection } from "./BookingSettingsSection"
import type { BookingDraft } from "./draft"
import { ScheduleWindowSection } from "./ScheduleWindowSection"
import { timeZoneOptions } from "./timeZones"
import { SCHEDULE_PROBLEM_KEYS, WeeklyAvailabilityEditor } from "./WeeklyAvailabilityEditor"

const DURATION_PRESETS = [15, 30, 45, 60, 90]
const CUSTOM = "custom"
type Unit = "minutes" | "hours"

/** Whole hours are edited as hours. */
const customFrom = (minutes: number): { value: string; unit: Unit } =>
  Number.isFinite(minutes) && minutes > 0 && minutes % 60 === 0 ? { value: String(minutes / 60), unit: "hours" } : { value: Number.isFinite(minutes) ? String(minutes) : "", unit: "minutes" }
const minutesOf = (value: string, unit: Unit): number => (/^\d+$/.test(value.trim()) ? Number(value) * (unit === "hours" ? 60 : 1) : Number.NaN)

/** Native select styled like the compact select triggers. */
export function CompactSelect({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <span className={cn("relative block", className)}>
      <select {...props} className={cn(COMPACT_INPUT_CLASS, "w-full appearance-none pr-7")}>
        {children}
      </select>
      <ChevronDown size={12} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden />
    </span>
  )
}

type Props = {
  draft: BookingDraft
  onChange: (patch: Partial<BookingDraft>) => void
  /** After "Next" was pressed: show "open at least one day". */
  showErrors: boolean
}

/** Step 1: name, duration, weekly hours, time zone, booking window and limits. */
export function BookingPageStep1({ draft, onChange, showErrors }: Props) {
  const { t, language } = useAgendaT()
  const zones = useMemo(() => timeZoneOptions(draft.timezone), [draft.timezone])
  const [isCustom, setIsCustom] = useState(() => !DURATION_PRESETS.includes(draft.durationMinutes))
  const [custom, setCustom] = useState(() => customFrom(draft.durationMinutes))
  const applyCustom = (next: { value: string; unit: Unit }) => {
    setCustom(next)
    onChange({ durationMinutes: minutesOf(next.value, next.unit) })
  }
  const noDay = showErrors && hoursError(draft.availability)?.key === "none"

  return (
    <div className="flex flex-col gap-4">
      <input
        value={draft.title}
        maxLength={200}
        onChange={(e) => onChange({ title: e.target.value })}
        aria-label={t("agendaPageName")}
        placeholder={t("agendaPageName")}
        className="h-7 w-full border-none bg-transparent p-0 text-body-16 font-bold text-neutral-700 outline-none placeholder:text-neutral-100"
      />

      <div className="flex items-start gap-4">
        <Timer size={20} className="mt-0.5 shrink-0 text-neutral-500" aria-hidden />
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="bp-duration" className="text-body-14 font-semibold text-neutral-900">
            {t("agendaPageDurationTitle")}
          </label>
          <div className="flex flex-col gap-2">
            <CompactSelect
              id="bp-duration"
              value={isCustom ? CUSTOM : String(draft.durationMinutes)}
              onChange={(e) => {
                if (e.target.value === CUSTOM) {
                  setIsCustom(true)
                  applyCustom(custom)
                  return
                }
                setIsCustom(false)
                onChange({ durationMinutes: Number(e.target.value) })
              }}
            >
              {DURATION_PRESETS.map((minutes) => (
                <option key={minutes} value={String(minutes)}>
                  {t("agendaPageMinutes", { count: minutes })}
                </option>
              ))}
              <option value={CUSTOM}>{t("agendaPageDurationCustom")}</option>
            </CompactSelect>
            {isCustom && (
              <div className="flex items-center gap-2">
                <input
                  inputMode="numeric"
                  aria-label={t("agendaPageDurationValue")}
                  value={custom.value}
                  onChange={(e) => applyCustom({ ...custom, value: e.target.value })}
                  className={cn(COMPACT_INPUT_CLASS, "w-16")}
                />
                <CompactSelect aria-label={t("agendaPageDurationUnit")} value={custom.unit} onChange={(e) => applyCustom({ ...custom, unit: e.target.value as Unit })} className="w-[110px]">
                  <option value="minutes">{t("agendaPageUnitMinutes")}</option>
                  <option value="hours">{t("agendaPageUnitHours")}</option>
                </CompactSelect>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="h-px w-full bg-neutral-50" />

      <div className="flex flex-col gap-2">
        <div className="flex items-start gap-4">
          <Clock size={20} className="mt-0.5 shrink-0 text-neutral-500" aria-hidden />
          <div className="flex flex-1 flex-col">
            <p className="text-body-14 font-semibold text-neutral-900">{t("agendaPageAvailabilityTitle")}</p>
            <p className="text-body-12 text-neutral-500">{t("agendaPageAvailabilityHint")}</p>
          </div>
        </div>
        <div className="pl-9">
          <WeeklyAvailabilityEditor value={draft.availability} onChange={(availability) => onChange({ availability })} t={t} language={language} />
          {noDay && (
            <p role="alert" className="text-body-12 text-error-dark">
              {t(SCHEDULE_PROBLEM_KEYS.none)}
            </p>
          )}
        </div>

        <div className="flex items-start gap-4">
          <Global size={20} className="mt-1 shrink-0 text-neutral-500" aria-hidden />
          <div className="flex flex-1 flex-col gap-1">
            <label htmlFor="bp-tz" className="text-body-14 font-semibold text-neutral-900">
              {t("agendaPageTimezone")}
            </label>
            <CompactSelect id="bp-tz" value={draft.timezone} onChange={(e) => onChange({ timezone: e.target.value })}>
              {zones.map((z) => (
                <option key={z.value} value={z.value}>
                  {z.label}
                </option>
              ))}
            </CompactSelect>
          </div>
        </div>
      </div>

      <div className="h-px w-full bg-neutral-50" />

      <ScheduleWindowSection maxAdvanceDays={draft.maxAdvanceDays} onMaxAdvanceDaysChange={(maxAdvanceDays) => onChange({ maxAdvanceDays })} t={t} />

      <div className="h-px w-full bg-neutral-50" />

      <BookingSettingsSection
        bufferMinutes={draft.bufferMinutes}
        onBufferMinutesChange={(bufferMinutes) => onChange({ bufferMinutes })}
        maxBookingsPerDay={draft.maxBookingsPerDay}
        onMaxBookingsPerDayChange={(maxBookingsPerDay) => onChange({ maxBookingsPerDay })}
        t={t}
      />
    </div>
  )
}
