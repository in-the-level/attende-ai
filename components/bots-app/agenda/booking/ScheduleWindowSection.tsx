"use client"

import { CalendarSearch } from "iconsax-react"
import type { AgendaT } from "../useAgendaT"
import { BookingCollapsibleSection } from "./BookingCollapsibleSection"
import { BookingIntegerInput } from "./BookingIntegerInput"

type Props = {
  /** How many days ahead guests can book (the page's `maxAdvance`, always in days). */
  maxAdvanceDays: number
  onMaxAdvanceDaysChange: (value: number) => void
  t: AgendaT
}

/** "Booking window": how far ahead guests can book. */
export function ScheduleWindowSection({ maxAdvanceDays, onMaxAdvanceDaysChange, t }: Props) {
  return (
    <BookingCollapsibleSection icon={<CalendarSearch size={20} />} title={t("agendaPageWindowTitle")} hint={t("agendaPageWindowHint")}>
      <div className="flex flex-col gap-2">
        <p className="text-body-12 font-semibold text-neutral-700">{t("agendaPageMaxAdvanceLabel")}</p>
        <div className="flex items-start gap-2">
          <BookingIntegerInput
            min={1}
            value={maxAdvanceDays}
            onChange={onMaxAdvanceDaysChange}
            aria-label={t("agendaPageMaxAdvance")}
            invalidMessage={t("agendaPageNumberMinOne")}
            className="w-20"
          />
          <span className="flex min-h-[28px] items-center text-body-12 text-neutral-500">{t("agendaPageMaxAdvanceAhead")}</span>
        </div>
      </div>
    </BookingCollapsibleSection>
  )
}
