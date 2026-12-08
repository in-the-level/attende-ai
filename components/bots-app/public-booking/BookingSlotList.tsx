"use client"

import { format } from "date-fns"
import { type RefObject, useMemo } from "react"
import { cn } from "@/lib/utils"
import type { ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"
import { INTL_LOCALES, type PublicSlot, type PublicT, zoneDayKey } from "./publicBookingApi"

type Props = {
  selectedDate: Date | null
  slots: PublicSlot[]
  selectedSlot: PublicSlot | null
  onSelectSlot: (slot: PublicSlot) => void
  visitorTimeZone: string
  language: ShellLanguage
  t: PublicT
  /** The day heading, focused when the phone layout swaps to the times. */
  headingRef?: RefObject<HTMLHeadingElement>
}

export function BookingSlotList({ selectedDate, slots, selectedSlot, onSelectSlot, visitorTimeZone, language, t, headingRef }: Props) {
  const locale = INTL_LOCALES[language]
  const timeFmt = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone: visitorTimeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), [locale, visitorTimeZone])
  // `selectedDate` is a local Date standing for a calendar day: format it without a zone.
  const dayHeaderFmt = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric" }), [locale])

  const daySlots = useMemo(() => {
    if (!selectedDate) return []
    const key = format(selectedDate, "yyyy-MM-dd")
    return slots.filter((slot) => zoneDayKey(slot.start, visitorTimeZone) === key).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
  }, [slots, selectedDate, visitorTimeZone])

  if (!selectedDate) {
    return <div className="flex flex-1 items-center justify-center py-8 text-center text-body-14 text-neutral-300">{t("pbPickDate")}</div>
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <h2 ref={headingRef} tabIndex={-1} className="shrink-0 text-body-14 font-semibold capitalize text-neutral-900 outline-none">
        {dayHeaderFmt.format(selectedDate)}
      </h2>
      {daySlots.length === 0 ? (
        <p className="text-body-14 text-neutral-300">{t("pbNoSlots")}</p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-1">
          {daySlots.map((slot) => {
            const selected = selectedSlot?.start === slot.start
            return (
              <button
                key={slot.start}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectSlot(slot)}
                className={cn(
                  "shrink-0 rounded border px-4 py-2 text-center text-body-14 transition-colors",
                  selected ? "border-primary bg-primary-clean font-semibold text-neutral-900" : "border-transparent bg-neutral-10 text-neutral-800 hover:bg-neutral-50"
                )}
              >
                {timeFmt.format(new Date(slot.start))}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
