"use client"

import { addMonths, format, startOfMonth } from "date-fns"
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { publicBookingEntries, type PublicBookingKey } from "lib/i18n/translations/attende/publicBooking"
import { translateShellEntry, type ShellEntry, type ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"
import { BookingConfirmation } from "./BookingConfirmation"
import { type BookingFormValues, BookingFormStep } from "./BookingFormStep"
import { BookingPageHeader } from "./BookingPageHeader"
import { BookingPickStep } from "./BookingPickStep"
import { BookingUnavailableState } from "./BookingUnavailableState"
import {
  callPublic,
  dateOfKey,
  detectTimeZone,
  ERROR_KEYS,
  monthRange,
  type PublicBookingPage,
  type PublicSlot,
  type PublicT,
  zoneDayKey,
  zoneLabelAt,
} from "./publicBookingApi"

export type { PublicBookingPage } from "./publicBookingApi"

type Props = { token: string; page: PublicBookingPage; language: ShellLanguage }
type Step = "pick" | "form" | "done"

const ENTRIES: Record<string, ShellEntry> = publicBookingEntries
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** With nothing bookable this month, the first visit pages forward at most this many months, then comes back. */
const MAX_AUTO_ADVANCE_MONTHS = 3

const MOBILE_QUERY = "(max-width: 767px)"
const subscribeMobile = (onChange: () => void) => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => undefined
  const mq = window.matchMedia(MOBILE_QUERY)
  mq.addEventListener("change", onChange)
  return () => mq.removeEventListener("change", onChange)
}
const mobileNow = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(MOBILE_QUERY).matches
const useIsMobile = () => useSyncExternalStore(subscribeMobile, mobileNow, () => false)

/**
 * Public booking flow (ported from the JSYNQ booking page): pick a day and a time in the visitor's own zone, then name,
 * e-mail and WhatsApp, then the confirmation. Slots load one visible month at a time from the Attende public routes.
 */
export function PublicBookingView({ token, page, language }: Props) {
  // The visitor's zone (and so "today" and the month shown) is known only in the browser: read it after mount so the
  // server HTML never disagrees with the first client render.
  const [timeZone, setTimeZone] = useState<string | null>(null)
  useEffect(() => setTimeZone(detectTimeZone()), [])
  if (!timeZone) {
    const t: PublicT = (key, replacements) => translateShellEntry(ENTRIES, language, key, replacements)
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-8 sm:py-10">
        <BookingPageHeader page={page} t={t} />
        <p className="text-body-14 text-neutral-300">{t("pbLoading")}</p>
      </main>
    )
  }
  return <BookingFlow token={token} page={page} language={language} timeZone={timeZone} />
}

function BookingFlow({ token, page, language, timeZone }: Props & { timeZone: string }) {
  const t: PublicT = useCallback((key, replacements) => translateShellEntry(ENTRIES, language, key, replacements), [language])
  const [todayKey] = useState(() => zoneDayKey(new Date(), timeZone))
  const isMobile = useIsMobile()

  const [step, setStep] = useState<Step>("pick")
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(dateOfKey(todayKey)))
  const [slots, setSlots] = useState<PublicSlot[]>([])
  const [isLoadingSlots, setIsLoadingSlots] = useState(true)
  const [slotsReady, setSlotsReady] = useState(false)
  const [slotsLoadError, setSlotsLoadError] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [reload, setReload] = useState(0)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<PublicSlot | null>(null)
  const [form, setForm] = useState<BookingFormValues>({ name: "", email: "", phone: "" })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<PublicBookingKey | null>(null)
  const [confirmed, setConfirmed] = useState<{ slot: PublicSlot; email: string } | null>(null)
  /** Nothing bookable in the months the first visit looked at. */
  const [noSlotsAhead, setNoSlotsAhead] = useState(false)
  const currentMonth = useMemo(() => startOfMonth(dateOfKey(todayKey)), [todayKey])
  const pickLabel = useMemo(() => zoneLabelAt(timeZone, selectedSlot ?? selectedDate), [timeZone, selectedSlot, selectedDate])

  const latestRequest = useRef(0)
  const hasAutoSelectedDate = useRef(false)
  const autoAdvancedMonths = useRef(0)

  // One request per visible month; only the latest one may write (the visitor can page faster than the network).
  useEffect(() => {
    const request = ++latestRequest.current
    const monthKey = format(visibleMonth, "yyyy-MM")
    const { from, to } = monthRange(visibleMonth)
    if (from >= to) {
      setSlots([])
      setIsLoadingSlots(false)
      setSlotsReady(true)
      return
    }
    setIsLoadingSlots(true)
    const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), timeZone })
    void callPublic<{ slots?: PublicSlot[]; unavailable?: string | null }>(`/api/attende/public/booking/${encodeURIComponent(token)}/slots?${query.toString()}`).then((result) => {
      if (request !== latestRequest.current) return
      setIsLoadingSlots(false)
      setSlotsReady(true)
      if (!result.ok) {
        setSlotsLoadError(true)
        return
      }
      setSlotsLoadError(false)
      if (result.data.unavailable) {
        setUnavailable(true)
        setSlots([])
        return
      }
      setSlots((result.data.slots ?? []).filter((slot) => zoneDayKey(slot.start, timeZone).slice(0, 7) === monthKey))
    })
  }, [token, timeZone, visibleMonth, reload])

  // First visit: select the first bookable day, paging forward past months with none. Phones start on the calendar.
  useEffect(() => {
    if (hasAutoSelectedDate.current || selectedDate || isLoadingSlots || !slotsReady || slotsLoadError || unavailable) return
    const firstKey = slots
      .map((slot) => zoneDayKey(slot.start, timeZone))
      .filter((key) => key >= todayKey)
      .sort()[0]
    if (firstKey) {
      hasAutoSelectedDate.current = true
      if (!mobileNow()) setSelectedDate(dateOfKey(firstKey))
      return
    }
    if (autoAdvancedMonths.current < MAX_AUTO_ADVANCE_MONTHS) {
      autoAdvancedMonths.current += 1
      // Loading again in the same commit, so this effect does not read the old month's (empty) slots twice.
      setIsLoadingSlots(true)
      setVisibleMonth((prev) => addMonths(prev, 1))
    } else {
      hasAutoSelectedDate.current = true
      setNoSlotsAhead(true)
      setIsLoadingSlots(true)
      setVisibleMonth(currentMonth)
    }
  }, [slots, isLoadingSlots, slotsReady, slotsLoadError, unavailable, selectedDate, timeZone, todayKey, currentMonth])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!selectedSlot || saving) return
    if (!form.name.trim() || !EMAIL_RE.test(form.email.trim()) || !form.phone.trim()) {
      setError("pbFieldsRequired")
      return
    }
    setSaving(true)
    setError(null)
    const slot = selectedSlot
    const result = await callPublic<{ startTime?: string; endTime?: string }>(`/api/attende/public/booking/${encodeURIComponent(token)}/book`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startTime: slot.start, visitorTimeZone: timeZone, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), website: "" }),
    })
    setSaving(false)
    if (result.ok) {
      setConfirmed({ slot: { start: result.data.startTime ?? slot.start, end: result.data.endTime ?? slot.end }, email: form.email.trim() })
      setStep("done")
      return
    }
    setError((result.code && ERROR_KEYS[result.code]) || (result.status === 429 ? "pbErrBusy" : "pbErrGeneric"))
    if (result.code === "SLOT_TAKEN") {
      // Someone else got it: back to the times, without that one, and reload the month.
      setSelectedSlot(null)
      setStep("pick")
      setSlots((prev) => prev.filter((s) => s.start !== slot.start))
      setReload((n) => n + 1)
    }
  }

  const notice = error ? (
    <p role="alert" className="rounded-lg bg-error-clean px-3 py-2 text-body-14 text-error-darkest">
      {t(error)}
    </p>
  ) : null

  if (unavailable) {
    return (
      <main>
        <BookingUnavailableState title={t("pbUnavailable")} hint={t("pbUnavailableHint")} logoUrl={page.company.logoUrl} pageTitle={page.title} />
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-8 sm:py-10">
      {step === "done" && confirmed ? (
        <div className="mx-auto w-full max-w-2xl">
          <BookingConfirmation
            page={page}
            slot={confirmed.slot}
            visitorTimeZone={timeZone}
            visitorTimeZoneLabel={zoneLabelAt(timeZone, confirmed.slot)}
            visitorEmail={confirmed.email}
            language={language}
            t={t}
          />
        </div>
      ) : step === "form" && selectedSlot ? (
        <div className="mx-auto w-full max-w-2xl">
          <BookingFormStep
            page={page}
            slot={selectedSlot}
            visitorTimeZone={timeZone}
            visitorTimeZoneLabel={zoneLabelAt(timeZone, selectedSlot)}
            values={form}
            onChange={setForm}
            saving={saving}
            notice={notice}
            onBack={() => {
              setError(null)
              setStep("pick")
            }}
            onSubmit={submit}
            language={language}
            t={t}
          />
        </div>
      ) : (
        <BookingPickStep
          page={page}
          visibleMonth={visibleMonth}
          onVisibleMonthChange={(month) => {
            hasAutoSelectedDate.current = true
            setNoSlotsAhead(false)
            setSelectedDate(null)
            setSelectedSlot(null)
            setVisibleMonth(month)
          }}
          slots={slots}
          isLoadingSlots={isLoadingSlots}
          slotsLoadError={slotsLoadError}
          onRetry={() => {
            setSlotsLoadError(false)
            setIsLoadingSlots(true)
            setReload((n) => n + 1)
          }}
          selectedDate={selectedDate}
          onSelectDate={(date) => {
            setSelectedDate(date)
            setSelectedSlot(null)
          }}
          onClearDate={() => {
            setSelectedDate(null)
            setSelectedSlot(null)
          }}
          selectedSlot={selectedSlot}
          onSelectSlot={(slot) => {
            setSelectedSlot(slot)
            setError(null)
          }}
          visitorTimeZone={timeZone}
          visitorTimeZoneLabel={pickLabel}
          todayKey={todayKey}
          noSlotsAhead={noSlotsAhead}
          notice={notice}
          onNext={() => {
            setError(null)
            setStep("form")
          }}
          isMobile={isMobile}
          language={language}
          t={t}
        />
      )}
    </main>
  )
}
