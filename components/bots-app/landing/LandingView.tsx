"use client"

import {
  ArrowRight2,
  CalendarTick,
  Flash,
  Instagram,
  MessageQuestion,
  Messages2,
  Profile2User,
  TickCircle,
  Whatsapp,
} from "iconsax-react"
import Link from "next/link"
import type { ReactNode } from "react"
import { useUserLanguage } from "context/UserLanguageContext"
import { APP_LANGUAGES, translateLocale } from "lib/i18n/translations/attende/locale"
import type { SignupPlan } from "lib/attende/signup/plans"
import { BOTS_BRAND, BOTS_ROUTES } from "../brand"
import { BrandMark } from "../BrandMark"
import { AttendeTranslationKey, useAttendeT } from "../nav/useAttendeT"
import { PlanCards } from "../pricing/PlanCards"
import { GlassPanel } from "../ui/GlassPanel"

const STEPS: { title: AttendeTranslationKey; body: AttendeTranslationKey }[] = [
  { title: "landingStep1Title", body: "landingStep1Body" },
  { title: "landingStep2Title", body: "landingStep2Body" },
  { title: "landingStep3Title", body: "landingStep3Body" },
]

const DOES: { icon: ReactNode; title: AttendeTranslationKey; body: AttendeTranslationKey }[] = [
  { icon: <Flash size={20} variant="Bold" />, title: "landingDoesReplyTitle", body: "landingDoesReplyBody" },
  {
    icon: <MessageQuestion size={20} variant="Bold" />,
    title: "landingDoesAnswerTitle",
    body: "landingDoesAnswerBody",
  },
  { icon: <CalendarTick size={20} variant="Bold" />, title: "landingDoesBookTitle", body: "landingDoesBookBody" },
  { icon: <Profile2User size={20} variant="Bold" />, title: "landingDoesHandoffTitle", body: "landingDoesHandoffBody" },
]

const FAQ: { q: AttendeTranslationKey; a: AttendeTranslationKey }[] = [
  { q: "landingFaqSetupQ", a: "landingFaqSetupA" },
  { q: "faqTrialQ", a: "faqTrialA" },
  { q: "faqHumanQ", a: "faqHumanA" },
  { q: "landingFaqCurrencyQ", a: "landingFaqCurrencyA" },
  { q: "faqChangeQ", a: "faqChangeA" },
]

const PLANS_ANCHOR = "planos"

/** Short labels keep the header on one line on phones. */
const LANGUAGE_SHORT = { portuguese: "PT", english: "EN", spanish: "ES" } as const

const primaryCta =
  "inline-flex h-11 items-center justify-center gap-2 rounded-control bg-primary px-5 text-copy font-semibold text-white no-underline transition-colors hover:bg-primary-dark"

type Props = { plans?: SignupPlan[] }

/**
 * Public landing page (`/` for visitors). Self-serve: the owner sets it up alone, so every main CTA goes to signup.
 * The "set it up for me" path is a separate JSYNQ product and only gets a secondary block. No customer claims,
 * numbers or logos: prices come from the plans endpoint, limits from `ATTENDE_TIERS`.
 */
export function LandingView({ plans = [] }: Props) {
  const { t } = useAttendeT()

  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingHeader />

      <main>
        <section className="bots-ink-panel overflow-hidden">
          <div className="bots-grid absolute inset-0 -z-10 opacity-60" aria-hidden />
          <div className="mx-auto grid w-full max-w-[1120px] items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:pb-24 lg:pt-20">
            <div className="flex flex-col items-start gap-6">
              <span className="inline-flex min-h-7 items-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-caption font-semibold text-primary-light">
                {t("landingBadge")}
              </span>
              <h1 className="bots-text-gradient text-[34px] font-semibold leading-[1.08] tracking-tight sm:text-[46px]">
                {t("landingTitle")}
              </h1>
              <p className="max-w-xl text-lead text-white/70">{t("landingSubtitle")}</p>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link href={BOTS_ROUTES.signup} className={primaryCta}>
                  {t("startTrial")}
                  <ArrowRight2 size={16} aria-hidden />
                </Link>
                <a
                  href={`#${PLANS_ANCHOR}`}
                  className="inline-flex h-11 items-center justify-center rounded-control border border-white/20 px-5 text-copy font-semibold text-white no-underline transition-colors hover:bg-white/10"
                >
                  {t("landingSeePlans")}
                </a>
              </div>
              <p className="text-label text-white/55">{t("pricingTrialNote")}</p>
            </div>
            <ChatPreview />
          </div>
        </section>

        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-24 px-4 py-20 sm:px-6">
          <section aria-labelledby="landing-how" className="flex flex-col gap-10">
            <SectionHeading id="landing-how" title={t("landingHowTitle")} subtitle={t("landingHowSubtitle")} />
            <ol className="grid gap-5 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="flex flex-col gap-3 rounded-card border border-border bg-surface p-6 shadow-[var(--bots-shadow-card)]"
                >
                  <span className="flex size-9 items-center justify-center rounded-full bg-primary-clean text-copy font-semibold text-primary-dark">
                    {index + 1}
                  </span>
                  <h3 className="text-lead font-semibold text-foreground">{t(step.title)}</h3>
                  <p className="text-copy text-muted-foreground">{t(step.body)}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="landing-does" className="flex flex-col gap-10">
            <SectionHeading id="landing-does" title={t("landingDoesTitle")} />
            <ul className="grid gap-5 sm:grid-cols-2">
              {DOES.map((item) => (
                <li
                  key={item.title}
                  className="flex gap-4 rounded-card border border-border bg-surface p-6 shadow-[var(--bots-shadow-card)]"
                >
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-control bg-primary-clean text-primary-dark"
                    aria-hidden
                  >
                    {item.icon}
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-lead font-semibold text-foreground">{t(item.title)}</h3>
                    <p className="text-copy text-muted-foreground">{t(item.body)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section id={PLANS_ANCHOR} aria-labelledby="landing-plans" className="flex scroll-mt-20 flex-col gap-10">
            <SectionHeading id="landing-plans" title={t("landingPlansTitle")} subtitle={t("landingPlansSubtitle")} />
            <PlanCards plans={plans} label={t("landingPlansTitle")} />
          </section>

          <section
            aria-labelledby="landing-dfy"
            data-testid="done-for-you"
            className="flex flex-col items-start gap-5 rounded-card border border-dashed border-input bg-muted p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
          >
            <div className="flex max-w-2xl flex-col gap-2">
              <h2 id="landing-dfy" className="text-title font-semibold text-foreground">
                {t("landingDfyTitle")}
              </h2>
              <p className="text-copy text-muted-foreground">{t("landingDfyBody")}</p>
            </div>
            <a
              href={BOTS_BRAND.doneForYouUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control border border-input bg-surface px-5 text-copy font-semibold text-foreground no-underline transition-colors hover:bg-background sm:w-auto"
            >
              {t("landingDfyCta")}
              <ArrowRight2 size={16} aria-hidden />
            </a>
          </section>

          <section aria-labelledby="landing-faq" className="mx-auto flex w-full max-w-2xl flex-col gap-6">
            <SectionHeading id="landing-faq" title={t("faqTitle")} />
            <div className="divide-y divide-border rounded-card border border-border bg-surface">
              {FAQ.map((item) => (
                <details key={item.q} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-copy font-semibold text-foreground marker:hidden">
                    {t(item.q)}
                    <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-2 text-copy leading-relaxed text-muted-foreground">{t(item.a)}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        <section className="bots-ink-panel">
          <div className="mx-auto flex w-full max-w-[1120px] flex-col items-center gap-5 px-4 py-16 text-center sm:px-6">
            <h2 className="bots-text-gradient text-[28px] font-semibold leading-tight tracking-tight sm:text-[34px]">
              {t("landingFinalTitle")}
            </h2>
            <p className="max-w-md text-lead text-white/70">{t("landingFinalBody")}</p>
            <Link href={BOTS_ROUTES.signup} className={primaryCta}>
              {t("startTrial")}
              <ArrowRight2 size={16} aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-[1120px] flex-col items-center gap-2 px-4 py-8 text-label text-muted-foreground sm:px-6">
        <p>
          {t("pricingHaveAccount")}{" "}
          <Link href={BOTS_ROUTES.login} className="font-semibold text-primary-dark underline underline-offset-2">
            {t("pricingSignIn")}
          </Link>
        </p>
      </footer>
    </div>
  )
}

function LandingHeader() {
  const { t, language } = useAttendeT()
  const { setUserLanguage } = useUserLanguage()
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link href={BOTS_ROUTES.home} className="flex items-center no-underline" aria-label={BOTS_BRAND.name}>
          <BrandMark size={30} className="hidden sm:inline-flex" />
          <BrandMark withName={false} size={30} className="sm:hidden" />
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <label className="sr-only" htmlFor="landing-language">
            {translateLocale(language, "languageLabel")}
          </label>
          <select
            id="landing-language"
            value={language}
            onChange={(event) => setUserLanguage(event.target.value as (typeof APP_LANGUAGES)[number]["id"])}
            className="h-9 rounded-control border border-input bg-surface px-2 text-label text-foreground"
          >
            {APP_LANGUAGES.map((option) => (
              <option key={option.id} value={option.id} title={option.name}>
                {LANGUAGE_SHORT[option.id]}
              </option>
            ))}
          </select>
          <Link
            href={BOTS_ROUTES.login}
            className="px-1 text-copy font-medium text-muted-foreground no-underline hover:text-foreground"
          >
            {t("pricingSignIn")}
          </Link>
          <Link
            href={BOTS_ROUTES.signup}
            className="inline-flex h-9 items-center whitespace-nowrap rounded-control bg-primary px-3.5 text-copy font-semibold text-white no-underline hover:bg-primary-dark"
          >
            {t("landingStartShort")}
          </Link>
        </div>
      </div>
    </header>
  )
}

function SectionHeading({ id, title, subtitle }: { id: string; title: string; subtitle?: string }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-2 text-center">
      <h2 id={id} className="text-[26px] font-semibold leading-tight tracking-tight text-foreground sm:text-[30px]">
        {title}
      </h2>
      {subtitle && <p className="text-lead text-muted-foreground">{subtitle}</p>}
    </div>
  )
}

/** Illustrative conversation (not a real customer): what an AI agent does on a channel, ending in a booking. */
function ChatPreview() {
  const { t } = useAttendeT()
  const bubbles: { from: "customer" | "ai"; text: AttendeTranslationKey }[] = [
    { from: "customer", text: "landingChatCustomer1" },
    { from: "ai", text: "landingChatAi1" },
    { from: "customer", text: "landingChatCustomer2" },
    { from: "ai", text: "landingChatAi2" },
  ]
  return (
    <figure aria-label={t("landingChatTitle")} className="w-full max-w-md justify-self-center">
      <GlassPanel className="flex flex-col gap-3 p-4 sm:p-5">
        <figcaption className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <span className="flex items-center gap-2 text-label font-semibold text-white/85">
            <Messages2 size={16} variant="Bold" className="text-primary-light" aria-hidden />
            {t("landingChatTitle")}
          </span>
          <span className="flex items-center gap-1.5 text-white/60" aria-hidden>
            <Whatsapp size={16} variant="Bold" />
            <Instagram size={16} variant="Bold" />
          </span>
        </figcaption>
        <ul className="flex flex-col gap-2.5">
          {bubbles.map((bubble) =>
            bubble.from === "customer" ? (
              <li
                key={bubble.text}
                className="max-w-[85%] self-start rounded-card rounded-tl-sm bg-white/10 px-3.5 py-2.5 text-copy text-white/90"
              >
                {t(bubble.text)}
              </li>
            ) : (
              <li key={bubble.text} className="flex max-w-[85%] flex-col gap-1 self-end">
                <span className="self-end text-caption text-primary-light">{t("landingChatAiLabel")}</span>
                <span className="rounded-card rounded-tr-sm bg-primary px-3.5 py-2.5 text-copy text-white">
                  {t(bubble.text)}
                </span>
              </li>
            )
          )}
        </ul>
        <p className="flex items-center gap-2 self-end rounded-full bg-primary/25 px-3 py-1 text-caption font-semibold text-primary-light">
          <TickCircle size={14} variant="Bold" aria-hidden />
          {t("landingChatBooked")}
        </p>
      </GlassPanel>
    </figure>
  )
}
