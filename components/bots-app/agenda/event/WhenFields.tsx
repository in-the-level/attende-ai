"use client"

import { ChevronDown } from "lucide-react"
import { useState } from "react"
import { Calendar } from "components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover"
import { Switch } from "components/ui/switch"
import { cn } from "@/lib/utils"
import { fromInputs, toDateInput } from "lib/attende/calendar/model"
import type { Language } from "lib/i18n/translations/profile"
import { DATE_FNS_LOCALE, WEEK_STARTS_ON } from "../panel/MonthTab"
import { useAgendaT } from "../useAgendaT"
import { FIELD_BUTTON_CLASS, FieldLabel } from "./fields"
import { formatTime, timeOptions } from "./time"

const INTL: Record<Language, string> = { english: "en", portuguese: "pt-BR", spanish: "es" }

/** "Wed, Dec 9" (plus the year when it is not this year). */
function formatDay(value: string, language: Language): string {
  const day = fromInputs(value, "12:00")
  const sameYear = day.getFullYear() === new Date().getFullYear()
  return new Intl.DateTimeFormat(INTL[language], { weekday: "short", day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) }).format(day)
}

/** Date button opening a month picker. `value` is "yyyy-MM-dd". */
function DateField({ value, onChange, label, muted = false }: { value: string; onChange: (next: string) => void; label: string; muted?: boolean }) {
  const { t, language } = useAgendaT()
  const selected = value ? fromInputs(value, "12:00") : undefined
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState<Date | undefined>(selected)

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setMonth(selected)
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <button type="button" aria-label={`${label}: ${value ? formatDay(value, language) : "—"}`} className={cn(FIELD_BUTTON_CLASS, "w-auto capitalize", muted && "text-neutral-500")}>
          {value ? formatDay(value, language) : "—"}
          <ChevronDown size={12} className="shrink-0 text-neutral-500" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto rounded-lg border-neutral-50 p-1">
        <Calendar
          mode="single"
          selected={selected}
          month={month}
          onMonthChange={setMonth}
          onSelect={(day) => {
            if (!day) return
            onChange(toDateInput(day))
            setOpen(false)
          }}
          initialFocus
          weekStartsOn={WEEK_STARTS_ON}
          locale={DATE_FNS_LOCALE[language]}
          labels={{ labelPrevious: () => t("agendaPrevMonth"), labelNext: () => t("agendaNextMonth") }}
          className="p-1"
          classNames={{
            caption_label: "text-body-13 font-semibold capitalize text-neutral-900",
            head_cell: "w-8 rounded-md text-body-11 font-normal capitalize text-neutral-400",
            row: "mt-1 flex w-full justify-center",
            cell: "relative size-8 p-0 text-center text-body-12",
            day: "size-8 rounded-full p-0 text-body-12 font-normal text-neutral-700 transition-colors hover:bg-neutral-10",
            day_selected: "!bg-primary-dark font-semibold !text-white hover:!bg-primary-dark",
            day_today: "font-semibold text-primary-dark",
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** Time select in 15-minute steps; an off-grid value (10:07) stays listed and selected. */
function TimeSelect({ value, onChange, label }: { value: string; onChange: (next: string) => void; label: string }) {
  const { language } = useAgendaT()
  return (
    <span className="relative">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn(FIELD_BUTTON_CLASS, "w-[104px] appearance-none pr-7 tabular-nums")}>
        {timeOptions(value).map((v) => (
          <option key={v} value={v}>
            {formatTime(v, language)}
          </option>
        ))}
      </select>
      <ChevronDown size={12} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden />
    </span>
  )
}

type WhenFieldsProps = {
  date: string
  endDate: string
  startTime: string
  endTime: string
  allDay: boolean
  onDateChange: (next: string) => void
  onEndDateChange: (next: string) => void
  onStartTimeChange: (next: string) => void
  onEndTimeChange: (next: string) => void
  onAllDayChange: (next: boolean) => void
}

/** "When": date, start and end times, end date (multi-day) and the all-day switch. */
export function WhenFields(p: WhenFieldsProps) {
  const { t } = useAgendaT()
  const multiDay = p.endDate !== p.date
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel>{t("agendaWhen")}</FieldLabel>
      <div className="flex flex-wrap items-center gap-1.5">
        <DateField value={p.date} onChange={p.onDateChange} label={t("agendaFieldDate")} />
        {!p.allDay && (
          <>
            <TimeSelect value={p.startTime} onChange={p.onStartTimeChange} label={t("agendaFieldStart")} />
            <span className="text-body-13 text-neutral-400" aria-hidden>
              –
            </span>
            <TimeSelect value={p.endTime} onChange={p.onEndTimeChange} label={t("agendaFieldEnd")} />
            {/* The end date: the start's day unless the event runs overnight or over several days. */}
            <DateField value={p.endDate} onChange={p.onEndDateChange} label={t("agendaFieldEndDate")} muted={!multiDay} />
          </>
        )}
      </div>
      <label htmlFor="agenda-all-day" className="flex h-9 w-fit cursor-pointer items-center gap-2 text-body-13 text-neutral-700">
        <Switch id="agenda-all-day" size="sm" checked={p.allDay} onCheckedChange={p.onAllDayChange} />
        {t("agendaFieldAllDay")}
      </label>
    </div>
  )
}
