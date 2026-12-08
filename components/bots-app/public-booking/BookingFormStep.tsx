"use client"

import { Loader2 } from "lucide-react"
import type { FormEvent, ReactNode } from "react"
import { Button } from "@/components/ui/button"
import type { ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"
import { CompanyAvatar, LocationText } from "./BookingPageHeader"
import { INTL_LOCALES, type PublicBookingPage, type PublicSlot, type PublicT } from "./publicBookingApi"

export type BookingFormValues = { name: string; email: string; phone: string }

type Props = {
  page: PublicBookingPage
  slot: PublicSlot
  visitorTimeZoneLabel: string
  visitorTimeZone: string
  values: BookingFormValues
  onChange: (values: BookingFormValues) => void
  saving: boolean
  notice: ReactNode
  onBack: () => void
  onSubmit: (event: FormEvent) => void
  language: ShellLanguage
  t: PublicT
}

const inputClass =
  "h-11 w-full rounded-lg border border-neutral-50 bg-white px-3 text-body-14 text-neutral-900 outline-none transition-colors placeholder:text-neutral-200 focus:border-primary"

/** When and where, then the visitor's name, e-mail and WhatsApp (all required: every Attende page asks for WhatsApp). */
export function BookingFormStep({ page, slot, visitorTimeZone, visitorTimeZoneLabel, values, onChange, saving, notice, onBack, onSubmit, language, t }: Props) {
  const locale = INTL_LOCALES[language]
  const dayLabel = new Intl.DateTimeFormat(locale, { timeZone: visitorTimeZone, weekday: "long", month: "long", day: "numeric" }).format(new Date(slot.start))
  const timeFmt = new Intl.DateTimeFormat(locale, { timeZone: visitorTimeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  const timeRange = `${timeFmt.format(new Date(slot.start))} - ${timeFmt.format(new Date(slot.end))}`

  const field = (key: keyof BookingFormValues, label: string, input: { type: string; autoComplete: string; maxLength: number; inputMode?: "tel" | "email" }) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`pb-${key}`} className="text-body-14 font-semibold text-neutral-700 after:ml-0.5 after:font-normal after:text-error after:content-['*']">
        {label}
      </label>
      <input
        id={`pb-${key}`}
        name={key}
        className={inputClass}
        required
        type={input.type}
        inputMode={input.inputMode}
        autoComplete={input.autoComplete}
        maxLength={input.maxLength}
        value={values[key]}
        onChange={(e) => onChange({ ...values, [key]: e.target.value })}
      />
    </div>
  )

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-2xl border border-neutral-50 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex items-center gap-4 sm:gap-6">
        <CompanyAvatar logoUrl={page.company.logoUrl} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="truncate text-body-14 font-semibold text-neutral-500">{page.company.name}</p>
          <p className="text-body-16 font-bold text-neutral-700">{page.title}</p>
          <div className="text-body-14 text-neutral-500">
            <p className="first-letter:uppercase">
              {dayLabel}, {timeRange}
            </p>
            <p>{visitorTimeZoneLabel}</p>
            <p>
              <LocationText location={page.location} t={t} />
            </p>
          </div>
        </div>
      </div>

      {page.location.kind === "jsynq_video" && <p className="text-body-12 text-neutral-300">{t("pbVideoInfoHint")}</p>}

      <div className="h-px w-full bg-neutral-50" />

      <h2 className="text-body-14 font-semibold text-neutral-700">{t("pbYourDetails")}</h2>

      {/* Honeypot: people never see or fill it; bots that do are rejected server side. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div className="flex flex-col gap-4">
        {field("name", t("pbName"), { type: "text", autoComplete: "name", maxLength: 200 })}
        {field("email", t("pbEmail"), { type: "email", autoComplete: "email", maxLength: 320, inputMode: "email" })}
        {field("phone", t("pbPhone"), { type: "tel", autoComplete: "tel", maxLength: 50, inputMode: "tel" })}
      </div>

      {notice}

      <div className="h-px w-full bg-neutral-50" />

      <div className="flex justify-between gap-3">
        <Button type="button" variant="outline" size="sm" onClick={onBack} className="border-neutral-50">
          {t("pbBack")}
        </Button>
        <Button type="submit" size="sm" disabled={saving} className="bg-primary px-4 text-body-14 font-semibold text-white hover:bg-primary-dark">
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("pbSaving")}
            </>
          ) : (
            t("pbConfirm")
          )}
        </Button>
      </div>
    </form>
  )
}
