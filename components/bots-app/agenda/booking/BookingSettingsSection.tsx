"use client"

import { Candle2 } from "iconsax-react"
import { Checkbox } from "components/ui/checkbox"
import type { AgendaT } from "../useAgendaT"
import { BookingCollapsibleSection } from "./BookingCollapsibleSection"
import { BookingIntegerInput } from "./BookingIntegerInput"

type Props = {
  /** 0 = no buffer. */
  bufferMinutes: number
  onBufferMinutesChange: (value: number) => void
  /** `null` = no daily limit. */
  maxBookingsPerDay: number | null
  onMaxBookingsPerDayChange: (value: number | null) => void
  t: AgendaT
}

/** "Booked event settings": buffer between bookings and a daily limit, each behind a checkbox. */
export function BookingSettingsSection({ bufferMinutes, onBufferMinutesChange, maxBookingsPerDay, onMaxBookingsPerDayChange, t }: Props) {
  const bufferEnabled = bufferMinutes > 0
  const maxPerDayEnabled = maxBookingsPerDay != null

  return (
    <BookingCollapsibleSection icon={<Candle2 size={20} />} title={t("agendaPageSettingsTitle")} hint={t("agendaPageSettingsHint")}>
      <div className="flex flex-col gap-2">
        <p className="text-body-12 font-semibold text-neutral-700">{t("agendaPageBufferLabel")}</p>
        <div className="flex items-start gap-2">
          <Checkbox className="mt-1.5" checked={bufferEnabled} aria-label={t("agendaPageBufferToggle")} onCheckedChange={(checked) => onBufferMinutesChange(checked ? 15 : 0)} />
          <BookingIntegerInput
            min={1}
            disabled={!bufferEnabled}
            value={bufferEnabled ? bufferMinutes : 15}
            onChange={onBufferMinutesChange}
            aria-label={t("agendaPageBuffer")}
            invalidMessage={t("agendaPageNumberMinOne")}
            className="w-20"
          />
          <span className="flex min-h-[28px] items-center text-body-12 text-neutral-500">{t("agendaPageUnitMinutes")}</span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-body-12 font-semibold text-neutral-700">{t("agendaPageMaxPerDayLabel")}</p>
        <div className="flex items-start gap-2">
          <Checkbox
            className="mt-1.5"
            checked={maxPerDayEnabled}
            aria-label={t("agendaPageMaxPerDayToggle")}
            onCheckedChange={(checked) => onMaxBookingsPerDayChange(checked ? 5 : null)}
          />
          <BookingIntegerInput
            min={1}
            disabled={!maxPerDayEnabled}
            value={maxBookingsPerDay ?? 5}
            onChange={onMaxBookingsPerDayChange}
            aria-label={t("agendaPageMaxPerDayLabel")}
            invalidMessage={t("agendaPageNumberMinOne")}
            className="w-20"
          />
        </div>
      </div>
    </BookingCollapsibleSection>
  )
}
