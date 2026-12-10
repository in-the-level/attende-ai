"use client"

import { TickCircle } from "iconsax-react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { ATTENDE_TIERS, AttendeTier } from "lib/attende/plans"
import { formatSignupPrice, pickMonthlyPrice, preferredCurrency, type SignupPlan } from "lib/attende/signup/plans"
import { BOTS_ROUTES } from "../brand"
import { AttendeTranslationKey, useAttendeT } from "../nav/useAttendeT"

const LOCALES = { english: "en-US", portuguese: "pt-BR", spanish: "es" } as const

const TIER_KEYS = {
  essencial: { name: "tierEssencial", forWho: "tierEssencialFor" },
  profissional: { name: "tierProfissional", forWho: "tierProfissionalFor" },
  escala: { name: "tierEscala", forWho: "tierEscalaFor" },
} as const satisfies Record<AttendeTier["id"], { name: AttendeTranslationKey; forWho: AttendeTranslationKey }>

type Props = { plans?: SignupPlan[]; label: string }

/**
 * The three tiers as cards (pricing page and landing page): price from the plans endpoint (or "shown at checkout"),
 * the limits from `ATTENDE_TIERS`, and a trial CTA that opens signup on that plan.
 */
export function PlanCards({ plans = [], label }: Props) {
  const { t, language } = useAttendeT()
  const locale = LOCALES[language] ?? "en-US"
  const n = (value: number) => value.toLocaleString(locale)

  const limitLines = (tier: AttendeTier): string[] => {
    const { lines, agents, aiRepliesPerMonth, seats, docs } = tier.limits
    return [
      lines === 1 ? t("limitLine") : t("limitLines", { count: n(lines) }),
      agents === 1 ? t("limitAgent") : t("limitAgents", { count: n(agents) }),
      t("limitReplies", { count: n(aiRepliesPerMonth) }),
      t("limitSeats", { count: n(seats) }),
      t("limitDocs", { count: n(docs) }),
    ]
  }

  return (
    <section aria-label={label} className="grid gap-5 md:grid-cols-3">
      {ATTENDE_TIERS.map((tier) => {
        const price = pickMonthlyPrice(
          plans.find((plan) => plan.tier === tier.id),
          preferredCurrency(language)
        )
        const keys = TIER_KEYS[tier.id]
        return (
          <article
            key={tier.id}
            data-tier={tier.id}
            className={cn(
              "relative flex flex-col gap-5 rounded-card border bg-surface p-6",
              tier.popular
                ? "border-primary shadow-[0_24px_48px_-24px_rgb(31_122_90/0.45)]"
                : "border-border shadow-[var(--bots-shadow-card)]"
            )}
          >
            {tier.popular && (
              <span className="absolute -top-3 left-6 inline-flex h-6 items-center rounded-full bg-primary px-3 text-caption font-semibold text-white">
                {t("tierPopular")}
              </span>
            )}
            <div className="flex flex-col gap-1">
              <h3 className="text-title font-semibold text-foreground">{t(keys.name)}</h3>
              <p className="text-label text-muted-foreground">{t(keys.forWho)}</p>
            </div>

            <div className="min-h-[52px]" data-testid={`price-${tier.id}`}>
              {price ? (
                <p className="flex items-baseline gap-1.5">
                  <span className="text-[32px] font-semibold tracking-tight text-foreground">
                    {formatSignupPrice(price, locale)}
                  </span>
                  <span className="text-copy text-muted-foreground">{t("perMonth")}</span>
                </p>
              ) : (
                <p className="pt-2 text-copy font-medium text-muted-foreground">{t("pricePending")}</p>
              )}
            </div>

            <Link
              href={`${BOTS_ROUTES.signup}?plan=${tier.id}`}
              className={cn(
                "inline-flex h-11 items-center justify-center rounded-control px-4 text-copy font-semibold no-underline transition-colors",
                tier.popular
                  ? "bg-primary text-white hover:bg-primary-dark"
                  : "border border-input bg-surface text-foreground hover:bg-muted"
              )}
            >
              {t("startTrial")}
            </Link>

            <ul className="flex flex-col gap-2.5 border-t border-border pt-5">
              {limitLines(tier).map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-copy text-foreground">
                  <TickCircle size={18} variant="Bold" className="mt-0.5 shrink-0 text-primary" aria-hidden />
                  {line}
                </li>
              ))}
              <li className="flex items-start gap-2.5 text-label text-muted-foreground">
                <TickCircle size={18} className="mt-0.5 shrink-0 text-muted-foreground/50" aria-hidden />
                {t("includedAll")}
              </li>
            </ul>
          </article>
        )
      })}
    </section>
  )
}
