"use client"

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react"
import type { CalendarLocation } from "lib/attende/calendar/types"
import { publicBookingEntries, type PublicBookingKey } from "lib/i18n/translations/attende/publicBooking"
import { translateShellEntry, type ShellEntry, type ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"

export type PublicBookingPage = {
  title: string
  durationMinutes: number
  timezone: string
  location: CalendarLocation
  company: { name: string; logoUrl: string | null }
}

type Slot = { start: string; end: string }
type Props = { token: string; page: PublicBookingPage; language: ShellLanguage }

const ENTRIES: Record<string, ShellEntry> = publicBookingEntries
const LOCALES: Record<ShellLanguage, string> = { english: "en-US", portuguese: "pt-BR", spanish: "es" }
const RANGE_DAYS = 60
const DAY_MS = 86_400_000

const ERROR_KEYS: Record<string, PublicBookingKey> = {
  SLOT_TAKEN: "pbErrSlotTaken",
  BOOKING_BUSY: "pbErrBusy",
  BOOKING_REJECTED: "pbErrRejected",
  BOOKING_UNAVAILABLE: "pbErrUnavailable",
}

type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string | undefined }

/** The Attende API wraps data as `{ success, data }` and errors as `{ error, code, reference, details }`; the UI branches on the code only. */
async function call<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, init)
    let body: unknown = null
    try {
      body = await response.json()
    } catch {
      body = null
    }
    const record = (body && typeof body === "object" ? body : {}) as { data?: T; reference?: unknown; details?: { code?: unknown } }
    if (!response.ok) {
      const code = typeof record.reference === "string" ? record.reference : typeof record.details?.code === "string" ? record.details.code : undefined
      return { ok: false, status: response.status, code }
    }
    return { ok: true, data: ("data" in record ? record.data : body) as T }
  } catch {
    return { ok: false, status: 0, code: undefined }
  }
}

function detectTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}

const dayKey = (iso: string, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso))

export function PublicBookingView({ token, page, language }: Props) {
  const t = useCallback((key: PublicBookingKey, replacements?: Record<string, string | number>) => translateShellEntry(ENTRIES, language, key, replacements), [language])
  const locale = LOCALES[language]
  const [timeZone] = useState(detectTimeZone)

  const [slots, setSlots] = useState<Slot[]>([])
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error" | "unavailable">("loading")
  const [day, setDay] = useState<string | null>(null)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [form, setForm] = useState({ name: "", email: "", phone: "" })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<PublicBookingKey | null>(null)
  const [confirmed, setConfirmed] = useState<Slot | null>(null)

  const loadSlots = useCallback(async () => {
    setLoadState("loading")
    const from = new Date()
    const to = new Date(from.getTime() + RANGE_DAYS * DAY_MS)
    const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), timeZone })
    const result = await call<{ slots: Slot[]; unavailable: string | null }>(`/api/attende/public/booking/${encodeURIComponent(token)}/slots?${query.toString()}`)
    if (!result.ok) {
      setLoadState("error")
      return
    }
    if (result.data.unavailable) {
      setSlots([])
      setLoadState("unavailable")
      return
    }
    setSlots(result.data.slots ?? [])
    setLoadState("ready")
  }, [token, timeZone])

  useEffect(() => {
    void loadSlots()
  }, [loadSlots])

  const days = useMemo(() => {
    const map = new Map<string, Slot[]>()
    for (const s of slots) {
      const key = dayKey(s.start, timeZone)
      map.set(key, [...(map.get(key) ?? []), s])
    }
    return [...map.entries()].map(([key, list]) => ({ key, list }))
  }, [slots, timeZone])

  const activeDay = days.find((d) => d.key === day) ?? days[0]

  const timeFmt = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), [locale, timeZone])
  const dayFmt = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone, weekday: "short", day: "numeric", month: "short" }), [locale, timeZone])
  const fullFmt = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" }), [locale, timeZone])
  const time = (iso: string) => timeFmt.format(new Date(iso))

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!slot || saving) return
    if (!form.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) || !form.phone.trim()) {
      setError("pbFieldsRequired")
      return
    }
    setSaving(true)
    setError(null)
    const result = await call<{ startTime: string; endTime: string }>(`/api/attende/public/booking/${encodeURIComponent(token)}/book`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startTime: slot.start, visitorTimeZone: timeZone, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), website: "" }),
    })
    setSaving(false)
    if (result.ok) {
      setConfirmed({ start: result.data.startTime ?? slot.start, end: result.data.endTime ?? slot.end })
      return
    }
    setError((result.code && ERROR_KEYS[result.code]) || (result.status === 429 ? "pbErrBusy" : "pbErrGeneric"))
    if (result.code === "SLOT_TAKEN") {
      setSlot(null)
      void loadSlots()
    }
  }

  const locationNode = (
    <>
      {page.location.kind === "in_person" && <span>{page.location.address}</span>}
      {page.location.kind === "jsynq_video" && <span>{t("pbLocationVideo")}</span>}
      {page.location.kind === "link" && (
        <a href={page.location.url} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-primary-dark underline">
          {page.location.url}
        </a>
      )}
    </>
  )

  const inputClass = "h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-body-14 text-neutral-900 outline-none focus:border-primary-dark"

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col gap-6 px-4 py-8 sm:py-12">
      <header className="flex items-center gap-3">
        {page.company.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={page.company.logoUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />
        )}
        <div className="min-w-0">
          <p className="truncate text-body-14 font-semibold text-neutral-600">{page.company.name}</p>
          <h1 className="text-heading-20 font-bold text-neutral-900">{page.title}</h1>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-14 text-neutral-600">
        <span>{t("pbDuration", { minutes: page.durationMinutes })}</span>
        <span className="flex items-center gap-1">{locationNode}</span>
      </div>

      {confirmed ? (
        <section className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5" aria-live="polite">
          <h2 className="text-heading-18 font-bold text-neutral-900">{t("pbConfirmedTitle")}</h2>
          <dl className="flex flex-col gap-2 text-body-14">
            <div>
              <dt className="font-semibold text-neutral-600">{t("pbConfirmedWhen")}</dt>
              <dd>
                {fullFmt.format(new Date(confirmed.start))}, {time(confirmed.start)} - {time(confirmed.end)} ({timeZone})
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-neutral-600">{t("pbConfirmedWhere")}</dt>
              <dd>{locationNode}</dd>
            </div>
          </dl>
        </section>
      ) : (
        <>
          {loadState === "loading" && <p className="text-body-14 text-neutral-600">{t("pbLoading")}</p>}
          {loadState === "unavailable" && <p className="text-body-14 text-neutral-600">{t("pbUnavailable")}</p>}
          {loadState === "error" && (
            <div className="flex flex-col items-start gap-2 text-body-14">
              <p className="text-neutral-700">{t("pbLoadError")}</p>
              <button type="button" onClick={() => void loadSlots()} className="font-semibold text-primary-dark underline">
                {t("pbRetry")}
              </button>
            </div>
          )}
          {loadState === "ready" && days.length === 0 && <p className="text-body-14 text-neutral-600">{t("pbNoSlots")}</p>}

          {loadState === "ready" && activeDay && (
            <section className="flex flex-col gap-4">
              <div>
                <h2 className="mb-2 text-body-14 font-semibold text-neutral-700">{t("pbPickDay")}</h2>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {days.map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      aria-pressed={d.key === activeDay.key}
                      onClick={() => {
                        setDay(d.key)
                        setSlot(null)
                      }}
                      className={`shrink-0 rounded-lg border px-3 py-2 text-body-14 ${d.key === activeDay.key ? "border-primary-dark bg-primary-dark text-white" : "border-neutral-200 bg-white text-neutral-800"}`}
                    >
                      {dayFmt.format(new Date(d.list[0]!.start))}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h2 className="mb-2 text-body-14 font-semibold text-neutral-700">{t("pbPickTime")}</h2>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {activeDay.list.map((s) => (
                    <button
                      key={s.start}
                      type="button"
                      aria-pressed={slot?.start === s.start}
                      onClick={() => {
                        setSlot(s)
                        setError(null)
                      }}
                      className={`h-11 rounded-lg border text-body-14 font-semibold ${slot?.start === s.start ? "border-primary-dark bg-primary-dark text-white" : "border-neutral-200 bg-white text-neutral-800"}`}
                    >
                      {time(s.start)}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-body-12 text-neutral-500">{t("pbTimesIn", { zone: timeZone })}</p>
              </div>
            </section>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-body-14 text-red-700">
              {t(error)}
            </p>
          )}

          {slot && (
            <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
              <h2 className="text-body-14 font-semibold text-neutral-700">{t("pbYourDetails")}</h2>
              <p className="text-body-14 text-neutral-600">{t("pbSelected", { when: `${dayFmt.format(new Date(slot.start))}, ${time(slot.start)}` })}</p>
              <label className="flex flex-col gap-1 text-body-14">
                {t("pbName")}
                <input className={inputClass} autoComplete="name" required maxLength={200} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1 text-body-14">
                {t("pbEmail")}
                <input className={inputClass} type="email" autoComplete="email" required maxLength={320} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1 text-body-14">
                {t("pbPhone")}
                <input className={inputClass} type="tel" autoComplete="tel" required maxLength={50} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </label>
              {/* Honeypot: people never see or fill it; bots that do are rejected server side. */}
              <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
              </div>
              <button type="submit" disabled={saving} className="h-11 rounded-lg bg-primary-dark text-body-14 font-semibold text-white disabled:opacity-60">
                {saving ? t("pbSaving") : t("pbConfirm")}
              </button>
            </form>
          )}
        </>
      )}
    </main>
  )
}
