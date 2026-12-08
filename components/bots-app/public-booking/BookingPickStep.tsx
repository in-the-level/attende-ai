"use client"

import { ArrowLeft, ArrowRight, Global } from "iconsax-react"
import { format } from "date-fns"
import { type ReactNode, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import type { ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"
import { BookingCalendar } from "./BookingCalendar"
import { BookingPageHeader } from "./BookingPageHeader"
import { BookingSlotList } from "./BookingSlotList"
import { INTL_LOCALES, type PublicBookingPage, type PublicSlot, type PublicT } from "./publicBookingApi"

type Props = {
  page: PublicBookingPage
  visibleMonth: Date
  onVisibleMonthChange: (date: Date) => void
  slots: PublicSlot[]
  isLoadingSlots: boolean
  slotsLoadError: boolean
  onRetry: () => void
  selectedDate: Date | null
  onSelectDate: (date: Date) => void
  /** Back from the time list to the calendar (phone layout). */
  onClearDate: () => void
  selectedSlot: PublicSlot | null
  onSelectSlot: (slot: PublicSlot) => void
  visitorTimeZone: string
  visitorTimeZoneLabel: string
  todayKey: string
  /** The first visit found nothing bookable in the next months. */
  noSlotsAhead: boolean
  /** A message above the card, e.g. "this time was just taken". */
  notice: ReactNode
  onNext: () => void
  /** Phones show one panel at a time: the calendar, then the times of the picked day. */
  isMobile: boolean
  language: ShellLanguage
  t: PublicT
}

export function BookingPickStep(props: Props) {
  const { page, visibleMonth, onVisibleMonthChange, slots, isLoadingSlots, slotsLoadError, onRetry, selectedDate, onSelectDate, onClearDate } = props
  const { selectedSlot, onSelectSlot, visitorTimeZone, visitorTimeZoneLabel, todayKey, noSlotsAhead, notice, onNext, isMobile, language, t } = props

  const gridRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const previousDate = useRef<Date | null>(selectedDate)

  // Phones swap panels: focus follows the swap (to the day's times, and back to the day that was picked).
  useEffect(() => {
    const previous = previousDate.current
    previousDate.current = selectedDate
    if (!isMobile) return
    if (selectedDate && !previous) headingRef.current?.focus()
    else if (!selectedDate && previous) {
      const button = gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${format(previous, "yyyy-MM-dd")}"]`)
      if (button && !button.disabled) button.focus()
      else gridRef.current?.focus()
    }
  }, [selectedDate, isMobile])

  const selectedSlotSummary = selectedSlot
    ? `${new Intl.DateTimeFormat(INTL_LOCALES[language], { timeZone: visitorTimeZone, month: "long", day: "numeric", year: "numeric" }).format(new Date(selectedSlot.start))} · ${new Intl.DateTimeFormat(INTL_LOCALES[language], { timeZone: visitorTimeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(selectedSlot.start))}`
    : ""

  const calendar = (
    <>
      <BookingCalendar
        visibleMonth={visibleMonth}
        onVisibleMonthChange={onVisibleMonthChange}
        slots={slots}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        visitorTimeZone={visitorTimeZone}
        todayKey={todayKey}
        isLoading={isLoadingSlots}
        gridRef={gridRef}
        language={language}
        t={t}
      />
      <p className="mt-4 flex items-center gap-1 text-body-12 text-neutral-300">
        <Global size={12} />
        {t("pbTimesIn", { zone: visitorTimeZoneLabel })}
      </p>
    </>
  )

  const slotList = (
    <BookingSlotList
      selectedDate={selectedDate}
      slots={slots}
      selectedSlot={selectedSlot}
      onSelectSlot={onSelectSlot}
      visitorTimeZone={visitorTimeZone}
      language={language}
      t={t}
      headingRef={headingRef}
    />
  )

  return (
    <div className="flex flex-col gap-4">
      <BookingPageHeader page={page} t={t} />

      {page.location.kind === "jsynq_video" && <p className="text-body-12 text-neutral-300">{t("pbVideoInfoHint")}</p>}

      {slotsLoadError && (
        <div className="flex flex-col items-center gap-1 text-center text-body-14" role="alert">
          <p className="text-error">{t("pbLoadError")}</p>
          <button type="button" onClick={onRetry} className="font-semibold text-primary-dark underline">
            {t("pbRetry")}
          </button>
        </div>
      )}

      {notice}

      {noSlotsAhead && <p className="text-center text-body-14 text-neutral-500">{t("pbNoSlots")}</p>}

      <div className="flex flex-col rounded-2xl border border-neutral-50 bg-white shadow-sm" aria-busy={isLoadingSlots}>
        {isMobile ? (
          !selectedDate ? (
            <div className="p-4 sm:p-6">{calendar}</div>
          ) : (
            <div className="flex min-h-[320px] flex-col p-4 sm:p-6">
              <button
                type="button"
                onClick={onClearDate}
                className="mb-3 flex w-fit items-center gap-1 rounded px-2 py-1 text-body-14 font-semibold text-neutral-500 hover:bg-neutral-10"
              >
                <ArrowLeft size={16} />
                {t("pbBack")}
              </button>
              {slotList}
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2">
            <div className="p-4 sm:p-6 md:border-r md:border-neutral-50">{calendar}</div>
            <div className="relative min-h-[240px]">
              {/* Absolutely positioned so the times never grow the row: it sizes to the calendar and this scrolls. */}
              <div className="flex flex-col p-4 sm:p-6 md:absolute md:inset-0">{slotList}</div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-neutral-50 px-4 py-3 sm:px-6">
          <p className="min-w-0 text-body-12 font-semibold text-neutral-500">{selectedSlotSummary}</p>
          <Button
            type="button"
            size="sm"
            disabled={!selectedSlot}
            onClick={onNext}
            className="shrink-0 gap-1 bg-primary px-4 text-body-14 font-semibold text-white hover:bg-primary-dark"
          >
            {t("pbNext")}
            <ArrowRight size={14} />
          </Button>
        </div>
      </div>
    </div>
  )
}
