"use client"

import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react"
import Link from "next/link"
import { useEffect, useId, useState } from "react"
import { cn } from "@/lib/utils"
import { useUserLanguage } from "context/UserLanguageContext"
import type { SignupPlan } from "lib/attende/signup/plans"
import { APP_LANGUAGES, translateLocale } from "lib/i18n/translations/attende/locale"
import { BOTS_BRAND, BOTS_ROUTES } from "../brand"
import { BrandMark } from "../BrandMark"
import { AttendeTranslationKey, useAttendeT } from "../nav/useAttendeT"
import { lpDisplay } from "./fonts"
import "./landing.css"
import { HeroInbox } from "./mockups/scenes"
import { useInView } from "./motion"
import { Reveal } from "./Reveal"
import { HowItWorks } from "./sections/HowItWorks"
import { Plans } from "./sections/Plans"
import { WhatItDoes } from "./sections/WhatItDoes"

const FAQ: { q: AttendeTranslationKey; a: AttendeTranslationKey }[] = [
  { q: "landingFaqSetupQ", a: "landingFaqSetupA" },
  { q: "faqTrialQ", a: "faqTrialA" },
  { q: "faqAiQ", a: "faqAiA" },
  { q: "faqHumanQ", a: "faqHumanA" },
  { q: "landingFaqCurrencyQ", a: "landingFaqCurrencyA" },
  { q: "faqChangeQ", a: "faqChangeA" },
]

/** Short labels keep the header on one line on phones. */
const LANGUAGE_SHORT = { portuguese: "PT", english: "EN", spanish: "ES" } as const

const ctaClass =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-foreground px-6 text-copy font-semibold text-background no-underline transition-transform duration-300 hover:-translate-y-0.5 active:translate-y-0"

type Props = { plans?: SignupPlan[] }

/**
 * Public landing page (`/` for visitors). Self-serve: every main CTA goes to signup. The mockups are drawn from the
 * app's own components and strings; the done-for-you product only gets a secondary block. No customer claims.
 */
export function LandingView({ plans = [] }: Props) {
  return (
    <div className={cn("lp min-h-screen", lpDisplay.variable)}>
      <LandingHeader />
      <main>
        <Hero />
        <HowItWorks />
        <WhatItDoes />
        <Statement />
        <Plans plans={plans} />
        <DoneForYou />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}

function LandingHeader() {
  const { t, language } = useAttendeT()
  const { setUserLanguage } = useUserLanguage()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8)
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [])
  const links: [string, AttendeTranslationKey][] = [
    ["#como-funciona", "landingNavHow"],
    ["#o-que-faz", "landingNavWhat"],
    ["#planos", "landingNavPlans"],
    ["#duvidas", "landingNavFaq"],
  ]
  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b transition-colors duration-300",
        scrolled ? "lp-rule bg-[rgb(var(--lp-paper)/0.94)] backdrop-blur-md" : "border-transparent"
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-6 px-4 sm:px-6">
        <Link href={BOTS_ROUTES.home} className="flex items-center no-underline" aria-label={BOTS_BRAND.name}>
          <BrandMark size={36} className="hidden origin-left scale-[0.8] sm:inline-flex" />
          <BrandMark withName={false} size={28} className="sm:hidden" />
        </Link>
        <nav aria-label={t("navMain")} className="hidden items-center gap-6 lg:flex">
          {links.map(([href, key]) => (
            <a
              key={href}
              href={href}
              className="text-label font-medium text-muted-foreground no-underline transition-colors hover:text-foreground"
            >
              {t(key)}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <label className="sr-only" htmlFor="lp-language">
            {translateLocale(language, "languageLabel")}
          </label>
          <select
            id="lp-language"
            value={language}
            onChange={(event) => setUserLanguage(event.target.value as (typeof APP_LANGUAGES)[number]["id"])}
            className="h-8 cursor-pointer rounded-full border-0 bg-transparent pl-1 pr-6 text-label font-medium text-muted-foreground hover:text-foreground"
          >
            {APP_LANGUAGES.map((option) => (
              <option key={option.id} value={option.id} title={option.name}>
                {LANGUAGE_SHORT[option.id]}
              </option>
            ))}
          </select>
          <Link
            href={BOTS_ROUTES.login}
            className="text-label font-medium text-muted-foreground no-underline hover:text-foreground"
          >
            {t("pricingSignIn")}
          </Link>
          <Link
            href={BOTS_ROUTES.signup}
            className="inline-flex h-9 items-center whitespace-nowrap rounded-full bg-foreground px-4 text-label font-semibold text-background no-underline transition-opacity hover:opacity-90"
          >
            {t("landingCtaShort")}
          </Link>
        </div>
      </div>
    </header>
  )
}

function Hero() {
  const { t } = useAttendeT()
  const [ref, inView] = useInView<HTMLDivElement>(0.2)
  return (
    <section
      aria-labelledby="lp-hero"
      className="relative overflow-hidden px-4 pb-12 pt-14 sm:px-6 sm:pt-20 lg:pb-16 lg:pt-24"
    >
      <div className="mx-auto w-full max-w-[1200px]">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16">
          <h1 id="lp-hero" className="lp-display lp-rise text-[44px] sm:text-[64px] lg:text-[80px]">
            {t("landingHeroTitle")}
          </h1>
          <div className="lp-rise flex flex-col gap-7 lg:pb-3" style={{ animationDelay: "120ms" }}>
            <p className="text-lead text-muted-foreground sm:text-[18px] sm:leading-[28px]">{t("landingHeroBody")}</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
              <Link href={BOTS_ROUTES.signup} className={ctaClass}>
                {t("landingCta")}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <a
                href="#como-funciona"
                className="inline-flex h-12 items-center justify-center gap-1.5 text-copy font-semibold text-foreground no-underline underline-offset-4 hover:underline"
              >
                {t("landingHeroSecondary")}
                <ArrowDown className="size-4" aria-hidden />
              </a>
            </div>
            <p className="text-label text-muted-foreground">{t("landingHeroNote")}</p>
          </div>
        </div>

        <div ref={ref} className="lp-rise relative mt-14 sm:mt-16" style={{ animationDelay: "240ms" }}>
          <figure aria-label={t("landingHeroFigure")} className="relative">
            <div aria-hidden>
              <HeroInbox playing={inView} />
            </div>
          </figure>
        </div>
      </div>
    </section>
  )
}

function Statement() {
  const { t } = useAttendeT()
  return (
    <section className="lp-ink px-4 py-24 sm:px-6 lg:py-32">
      <Reveal className="mx-auto flex w-full max-w-[1200px] flex-col gap-8">
        <p className="lp-display max-w-4xl text-[36px] text-white sm:text-[56px]">{t("landingStatement")}</p>
        <p className="max-w-xl text-lead text-white/60 sm:text-[18px] sm:leading-[28px]">{t("landingStatementBody")}</p>
      </Reveal>
    </section>
  )
}

function DoneForYou() {
  const { t } = useAttendeT()
  return (
    <section aria-labelledby="lp-dfy" data-testid="done-for-you" className="px-4 sm:px-6">
      <Reveal className="lp-rule mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-6 border-y py-12 md:grid-cols-[minmax(0,4fr)_minmax(0,6fr)_auto] md:items-center md:gap-10">
        <h2 id="lp-dfy" className="lp-display text-[26px] sm:text-[30px]">
          {t("landingDfyTitle")}
        </h2>
        <p className="text-copy leading-relaxed text-muted-foreground">{t("landingDfyBody")}</p>
        <a
          href={BOTS_BRAND.doneForYouUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-input px-5 text-copy font-semibold text-foreground no-underline transition-colors hover:bg-muted"
        >
          {t("landingDfyCta")}
          <ArrowUpRight className="size-4" aria-hidden />
        </a>
      </Reveal>
    </section>
  )
}

function Faq() {
  const { t } = useAttendeT()
  const [open, setOpen] = useState<number | null>(0)
  const baseId = useId()
  return (
    <section id="duvidas" aria-labelledby="lp-faq" className="scroll-mt-20 px-4 py-24 sm:px-6 lg:py-32">
      <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        <Reveal>
          <h2 id="lp-faq" className="lp-display text-[36px] sm:text-[44px]">
            {t("landingFaqTitle")}
          </h2>
        </Reveal>
        <Reveal as="ul" className="lp-rule border-t">
          {FAQ.map((item, index) => {
            const isOpen = open === index
            const panelId = `${baseId}-${index}`
            return (
              <li key={item.q} className="lp-rule border-b">
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-6 py-5 text-left text-lead font-semibold text-foreground"
                  >
                    {t(item.q)}
                    <span
                      aria-hidden
                      className={cn(
                        "relative size-4 shrink-0 transition-transform duration-300",
                        isOpen && "rotate-45"
                      )}
                    >
                      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-foreground" />
                      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground" />
                    </span>
                  </button>
                </h3>
                <div id={panelId} className="lp-collapse" data-open={isOpen} aria-hidden={!isOpen}>
                  <div className="overflow-hidden">
                    <p className="max-w-2xl pb-6 text-copy leading-relaxed text-muted-foreground">{t(item.a)}</p>
                  </div>
                </div>
              </li>
            )
          })}
        </Reveal>
      </div>
    </section>
  )
}

function FinalCta() {
  const { t } = useAttendeT()
  return (
    <section className="lp-ink px-4 py-24 sm:px-6 lg:py-36">
      <Reveal className="mx-auto flex w-full max-w-[1200px] flex-col items-start gap-8">
        <h2 className="lp-display max-w-4xl text-[40px] text-white sm:text-[64px]">{t("landingFinalTitle")}</h2>
        <p className="text-lead text-white/60 sm:text-[18px]">{t("landingFinalBody")}</p>
        <Link
          href={BOTS_ROUTES.signup}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-copy font-semibold text-[#0e1013] no-underline transition-transform duration-300 hover:-translate-y-0.5"
        >
          {t("landingCta")}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </Reveal>
    </section>
  )
}

function Footer() {
  const { t } = useAttendeT()
  return (
    <footer className="px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <BrandMark size={36} className="origin-left scale-[0.75]" />
        <nav
          aria-label={t("landingNavPlans")}
          className="flex flex-wrap gap-x-6 gap-y-2 text-label text-muted-foreground"
        >
          <a href="#planos" className="no-underline hover:text-foreground">
            {t("landingNavPlans")}
          </a>
          <a href="#duvidas" className="no-underline hover:text-foreground">
            {t("landingNavFaq")}
          </a>
          <Link href={BOTS_ROUTES.login} className="no-underline hover:text-foreground">
            {t("pricingSignIn")}
          </Link>
          <span>
            © {new Date().getFullYear()} {BOTS_BRAND.name}
          </span>
        </nav>
      </div>
    </footer>
  )
}
