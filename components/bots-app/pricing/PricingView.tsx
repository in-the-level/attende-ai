"use client"

import Link from "next/link"
import { type SignupPlan } from "lib/attende/signup/plans"
import { BOTS_BRAND, BOTS_ROUTES } from "../brand"
import { BrandMark } from "../BrandMark"
import { BookDemoButton } from "../nav/BookDemoButton"
import { AttendeTranslationKey, useAttendeT } from "../nav/useAttendeT"
import { PlanCards } from "./PlanCards"

const FAQ: { q: AttendeTranslationKey; a: AttendeTranslationKey }[] = [
  { q: "faqTrialQ", a: "faqTrialA" },
  { q: "faqLinesQ", a: "faqLinesA" },
  { q: "faqAiQ", a: "faqAiA" },
  { q: "faqHumanQ", a: "faqHumanA" },
  { q: "faqChangeQ", a: "faqChangeA" },
]

type Props = { plans?: SignupPlan[] }

/** Public marketing page: three tiers, the free trial, a FAQ and the two CTAs (start trial / book a demo). */
export function PricingView({ plans = [] }: Props) {
  const { t } = useAttendeT()
  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href={BOTS_ROUTES.pricing}
            className="flex items-center gap-2.5 no-underline"
            aria-label={BOTS_BRAND.name}
          >
            <BrandMark size={30} />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href={BOTS_ROUTES.login}
              className="text-copy font-medium text-muted-foreground hover:text-foreground"
            >
              {t("pricingSignIn")}
            </Link>
            <Link
              href={BOTS_ROUTES.signup}
              className="hidden h-9 items-center rounded-lg bg-primary px-3.5 text-copy font-semibold text-white no-underline hover:bg-primary-dark sm:inline-flex"
            >
              {t("startTrial")}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-16 px-4 pb-24 pt-14 sm:px-6">
        <section className="mx-auto flex max-w-2xl flex-col items-center gap-4 text-center">
          <span className="inline-flex h-7 items-center rounded-full bg-primary-clean px-3 text-caption font-semibold text-primary-dark">
            {t("pricingTrialBadge")}
          </span>
          <h1 className="text-[34px] font-semibold leading-tight tracking-tight text-foreground sm:text-[42px]">
            {t("pricingTitle")}
          </h1>
          <p className="text-lead text-muted-foreground">{t("pricingSubtitle")}</p>
        </section>

        <PlanCards plans={plans} label={t("pricingTitle")} />

        <p className="-mt-8 text-center text-label text-muted-foreground">{t("pricingTrialNote")}</p>

        <section className="flex flex-col items-center gap-4 rounded-card border border-border bg-white px-6 py-10 text-center shadow-[var(--bots-shadow-card)]">
          <h2 className="text-title font-semibold text-foreground">{t("bookDemo")}</h2>
          <p className="max-w-md text-copy text-muted-foreground">{t("bookDemoHint")}</p>
          <BookDemoButton appearance="solid" className="h-11 px-5" />
        </section>

        <section aria-labelledby="pricing-faq" className="mx-auto flex w-full max-w-2xl flex-col gap-4">
          <h2 id="pricing-faq" className="text-center text-title font-semibold text-foreground">
            {t("faqTitle")}
          </h2>
          <div className="divide-y divide-border rounded-card border border-border bg-white">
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

        <footer className="flex flex-col items-center gap-2 text-label text-muted-foreground">
          <p>
            {t("pricingHaveAccount")}{" "}
            <Link href={BOTS_ROUTES.login} className="font-semibold text-primary-dark underline underline-offset-2">
              {t("pricingSignIn")}
            </Link>
          </p>
        </footer>
      </main>
    </div>
  )
}
