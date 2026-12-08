import { Check } from "lucide-react"
import type { ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"
import { CompanyAvatar, LocationText } from "./BookingPageHeader"
import { INTL_LOCALES, type PublicBookingPage, type PublicSlot, type PublicT } from "./publicBookingApi"

type Props = {
  page: PublicBookingPage
  slot: PublicSlot
  visitorTimeZone: string
  visitorTimeZoneLabel: string
  visitorEmail: string
  language: ShellLanguage
  t: PublicT
}

export function BookingConfirmation({ page, slot, visitorTimeZone, visitorTimeZoneLabel, visitorEmail, language, t }: Props) {
  const locale = INTL_LOCALES[language]
  const dayLabel = new Intl.DateTimeFormat(locale, { timeZone: visitorTimeZone, weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date(slot.start))
  const timeFmt = new Intl.DateTimeFormat(locale, { timeZone: visitorTimeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  const timeRange = `${timeFmt.format(new Date(slot.start))} - ${timeFmt.format(new Date(slot.end))}`

  return (
    <section className="flex w-full flex-col items-center gap-6 py-6 text-center" aria-live="polite">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-success-clean">
        <Check size={24} className="text-success" />
      </div>

      <div className="flex flex-col items-center gap-2">
        <h1 className="text-heading-24 font-semibold text-neutral-900 sm:text-heading-32">{t("pbConfirmedTitle")}</h1>
        <p className="text-body-16 text-neutral-500">{t("pbConfirmedHint")}</p>
        <p className="break-all text-body-18 font-semibold text-success">{visitorEmail}</p>
      </div>

      <div className="flex w-full max-w-lg flex-col gap-4 rounded-lg border border-neutral-50 bg-white px-4 py-4 text-left sm:px-6">
        <div className="flex items-center gap-4 sm:gap-6">
          <CompanyAvatar logoUrl={page.company.logoUrl} size="lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="truncate text-body-14 font-semibold text-neutral-500">{page.company.name}</p>
            <p className="text-body-18 font-bold text-neutral-700">{page.title}</p>
          </div>
        </div>
        <dl className="flex flex-col gap-2 text-body-14">
          <div>
            <dt className="font-semibold text-neutral-600">{t("pbConfirmedWhen")}</dt>
            <dd className="text-neutral-500">
              <span className="first-letter:uppercase">{`${dayLabel}, ${timeRange}`}</span>
              <br />
              {visitorTimeZoneLabel}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-neutral-600">{t("pbConfirmedWhere")}</dt>
            <dd className="text-neutral-500">
              <LocationText location={page.location} t={t} />
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
