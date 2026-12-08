"use client"

import type { Locale } from "date-fns"
import { enUS, es, ptBR } from "date-fns/locale"
import { memo, useEffect, useMemo, useState } from "react"
import { Calendar } from "components/ui/calendar"
import { visibleDays } from "lib/attende/calendar/model"
import type { AgendaView } from "lib/attende/calendar/types"
import type { Language } from "lib/i18n/translations/profile"
import { useAgendaT } from "../useAgendaT"

export const DATE_FNS_LOCALE: Record<Language, Locale> = { english: enUS, portuguese: ptBR, spanish: es }
/** Monday, like the grid (`firstDay`) and the request range (`rangeOf`). */
export const WEEK_STARTS_ON = 1

export type MonthTabProps = {
  /** The grid's date. */
  date: Date
  view: AgendaView
  onSelectDate: (date: Date) => void
}

/** "Month" tab: mini month; a click moves the grid to that day. The days on the grid are highlighted. */
function MonthTabImpl({ date, view, onSelectDate }: MonthTabProps) {
  const { t, language } = useAgendaT()
  const [month, setMonth] = useState(date)
  // The grid moved (toolbar, today): show its month.
  useEffect(() => setMonth(date), [date])
  const onGrid = useMemo(() => (view === "month" ? [] : visibleDays(view, date)), [view, date])

  return (
    <div className="rounded-lg bg-white px-1 py-1.5">
      <Calendar
        mode="single"
        required
        selected={date}
        onSelect={(day) => day && onSelectDate(day)}
        month={month}
        onMonthChange={setMonth}
        weekStartsOn={WEEK_STARTS_ON}
        locale={DATE_FNS_LOCALE[language]}
        labels={{ labelPrevious: () => t("agendaPrevMonth"), labelNext: () => t("agendaNextMonth") }}
        modifiers={{ onGrid }}
        modifiersClassNames={{ onGrid: "!bg-primary-clean font-semibold !text-primary-darkest" }}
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
    </div>
  )
}

export const MonthTab = memo(MonthTabImpl)
