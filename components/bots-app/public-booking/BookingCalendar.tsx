"use client"

import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from "date-fns"
import { enUS, es, ptBR } from "date-fns/locale"
import { ArrowLeft2, ArrowRight2 } from "iconsax-react"
import { type RefObject, useMemo } from "react"
import { cn } from "@/lib/utils"
import type { ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"
import { INTL_LOCALES, type PublicSlot, type PublicT, zoneDayKey } from "./publicBookingApi"

const DATE_FNS_LOCALES = { english: enUS, portuguese: ptBR, spanish: es } as const

type Props = {
  visibleMonth: Date
  onVisibleMonthChange: (date: Date) => void
  slots: PublicSlot[]
  selectedDate: Date | null
  onSelectDate: (date: Date) => void
  visitorTimeZone: string
  /** "yyyy-MM-dd" of today in the visitor's zone. */
  todayKey: string
  isLoading: boolean
  language: ShellLanguage
  t: PublicT
  /** The day grid, so the phone layout can bring focus back to it. */
  gridRef?: RefObject<HTMLDivElement>
}

/**
 * Month grid of the visitor's calendar days. The grid's Date objects only carry a day (their local y/m/d); which days
 * are bookable is decided by day keys in the visitor's zone, so the grid is right whatever zone the browser runs in.
 */
export function BookingCalendar({ visibleMonth, onVisibleMonthChange, slots, selectedDate, onSelectDate, visitorTimeZone, todayKey, isLoading, language, t, gridRef }: Props) {
  const locale = DATE_FNS_LOCALES[language]
  const dayLabel = useMemo(
    () => new Intl.DateTimeFormat(INTL_LOCALES[language], { weekday: "long", month: "long", day: "numeric" }),
    [language]
  )

  const availableDayKeys = useMemo(() => new Set(slots.map((slot) => zoneDayKey(slot.start, visitorTimeZone))), [slots, visitorTimeZone])

  const days = useMemo(() => eachDayOfInterval({ start: startOfWeek(startOfMonth(visibleMonth)), end: endOfWeek(endOfMonth(visibleMonth)) }), [visibleMonth])

  const isAtCurrentMonth = format(visibleMonth, "yyyy-MM") <= todayKey.slice(0, 7)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-body-14 font-semibold capitalize text-neutral-900" aria-live="polite">{format(visibleMonth, "LLLL yyyy", { locale })}</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={isAtCurrentMonth}
            onClick={() => onVisibleMonthChange(addMonths(visibleMonth, -1))}
            className="flex size-10 items-center justify-center rounded hover:bg-neutral-10 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
            aria-label={t("pbPrevMonth")}
          >
            <ArrowLeft2 size={16} className="text-neutral-500" />
          </button>
          <button
            type="button"
            onClick={() => onVisibleMonthChange(addMonths(visibleMonth, 1))}
            className="flex size-10 items-center justify-center rounded hover:bg-neutral-10"
            aria-label={t("pbNextMonth")}
          >
            <ArrowRight2 size={16} className="text-neutral-500" />
          </button>
        </div>
      </div>

      <p className="text-body-12 text-neutral-300">{t("pbSelectDay")}</p>

      <div ref={gridRef} role="group" aria-label={t("pbSelectDay")} tabIndex={-1} className="grid grid-cols-7 gap-1 text-center outline-none">
        {days.slice(0, 7).map((day) => (
          <span key={`h-${day.toISOString()}`} className="text-body-10 font-medium uppercase text-neutral-300" aria-hidden="true">
            {format(day, "EEEEE", { locale })}
          </span>
        ))}

        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd")
          const isCurrentMonth = isSameMonth(day, visibleMonth)
          const isAvailable = isCurrentMonth && key >= todayKey && availableDayKeys.has(key) && !isLoading
          const isSelected = !!selectedDate && isSameDay(day, selectedDate)
          return (
            <button
              key={day.toISOString()}
              type="button"
              data-day={isCurrentMonth ? key : undefined}
              disabled={!isAvailable}
              aria-hidden={isCurrentMonth ? undefined : true}
              tabIndex={isCurrentMonth ? undefined : -1}
              aria-label={isCurrentMonth ? dayLabel.format(day) : undefined}
              aria-pressed={isCurrentMonth ? isSelected : undefined}
              onClick={() => onSelectDate(day)}
              className={cn(
                "flex aspect-square items-center justify-center rounded-full text-body-14",
                !isCurrentMonth && "text-transparent",
                isCurrentMonth && !isAvailable && "text-neutral-100",
                isAvailable && "font-semibold text-neutral-800 hover:bg-neutral-10",
                isSelected && "bg-primary text-white hover:bg-primary"
              )}
            >
              {format(day, "d")}
            </button>
          )
        })}
      </div>
    </div>
  )
}
