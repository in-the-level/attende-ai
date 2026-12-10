"use client"

import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"
import { cn } from "@/lib/utils"
import { BOTS_ROUTES } from "components/bots-app/brand"
import { AttendeTranslationKey, useAttendeT } from "components/bots-app/nav/useAttendeT"
import { ATTENDE_TIERS, type AttendeTier } from "lib/attende/plans"
import { formatSignupPrice, pickMonthlyPrice, preferredCurrency, type SignupPlan } from "lib/attende/signup/plans"
import { Reveal } from "../Reveal"

const LOCALES = { english: "en-US", portuguese: "pt-BR", spanish: "es" } as const

const TIER_KEYS = {
  essencial: { name: "tierEssencial", forWho: "tierEssencialFor" },
  profissional: { name: "tierProfissional", forWho: "tierProfissionalFor" },
  escala: { name: "tierEscala", forWho: "tierEscalaFor" },
} as const satisfies Record<AttendeTier["id"], { name: AttendeTranslationKey; forWho: AttendeTranslationKey }>

const TOP = ATTENDE_TIERS[ATTENDE_TIERS.length - 1]!.limits
/** Slider stops for AI replies, up to the biggest plan's allowance (never past what a plan offers). */
const REPLY_STOPS = [250, 500, 750, 1000, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000].filter(
  (n) => n <= TOP.aiRepliesPerMonth
)
const LINE_STOPS = Array.from({ length: TOP.lines }, (_, i) => i + 1)

/** Smallest tier whose limits cover both needs. */
export function fitTier(replies: number, lines: number): AttendeTier {
  return (
    ATTENDE_TIERS.find((tier) => tier.limits.aiRepliesPerMonth >= replies && tier.limits.lines >= lines) ??
    ATTENDE_TIERS[ATTENDE_TIERS.length - 1]!
  )
}

type Props = { plans: SignupPlan[] }

export function Plans({ plans }: Props) {
  const { t, language } = useAttendeT()
  const locale = LOCALES[language] ?? "en-US"
  const n = (value: number) => value.toLocaleString(locale)
  const [replyIndex, setReplyIndex] = useState(REPLY_STOPS.indexOf(1000) >= 0 ? REPLY_STOPS.indexOf(1000) : 0)
  const [lineIndex, setLineIndex] = useState(0)
  const replies = REPLY_STOPS[replyIndex]!
  const lines = LINE_STOPS[lineIndex]!
  const fit = fitTier(replies, lines)
  const repliesId = useId()
  const linesId = useId()

  const limitLines = (tier: AttendeTier): string[] => {
    const { lines: l, agents, aiRepliesPerMonth, seats, docs } = tier.limits
    return [
      t("limitReplies", { count: n(aiRepliesPerMonth) }),
      l === 1 ? t("limitLine") : t("limitLines", { count: n(l) }),
      agents === 1 ? t("limitAgent") : t("limitAgents", { count: n(agents) }),
      t("limitSeats", { count: n(seats) }),
      t("limitDocs", { count: n(docs) }),
    ]
  }

  return (
    <section id="planos" aria-labelledby="lp-plans" className="scroll-mt-20 px-4 py-24 sm:px-6 lg:py-32">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-12 lg:gap-16">
        <Reveal className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-end lg:gap-16">
          <div className="flex flex-col gap-4">
            <p className="text-label font-semibold text-primary-dark">{t("landingPlansEyebrow")}</p>
            <h2 id="lp-plans" className="lp-display text-[36px] sm:text-[52px]">
              {t("landingPlansTitle")}
            </h2>
            <p className="text-lead text-muted-foreground">{t("landingPlansBody")}</p>
          </div>

          <div className="lp-rule flex flex-col gap-6 rounded-[18px] border bg-surface p-5 sm:p-6">
            <span className="text-copy font-semibold text-foreground">{t("landingFitTitle")}</span>
            <Slider
              id={repliesId}
              label={t("landingFitReplies")}
              value={n(replies)}
              index={replyIndex}
              max={REPLY_STOPS.length - 1}
              onChange={setReplyIndex}
            />
            <Slider
              id={linesId}
              label={t("landingFitLines")}
              value={n(lines)}
              index={lineIndex}
              max={LINE_STOPS.length - 1}
              onChange={setLineIndex}
            />
            <p className="lp-rule flex items-center gap-2 border-t pt-4 text-copy text-foreground" aria-live="polite">
              <span className="size-2 rounded-full bg-primary-dark" aria-hidden />
              {t("landingFitResult", { plan: t(TIER_KEYS[fit.id].name) })}
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:gap-6">
          {ATTENDE_TIERS.map((tier, index) => {
            const price = pickMonthlyPrice(
              plans.find((plan) => plan.tier === tier.id),
              preferredCurrency(language)
            )
            const keys = TIER_KEYS[tier.id]
            const on = tier.id === fit.id
            return (
              <Reveal key={tier.id} delay={index * 80}>
                <article
                  data-tier={tier.id}
                  data-fit={on || undefined}
                  className={cn(
                    "flex h-full flex-col gap-6 rounded-[18px] border bg-surface p-6 transition-[border-color,box-shadow,transform] duration-500 lg:p-8",
                    on
                      ? "border-primary-dark shadow-[0_30px_60px_-30px_rgb(31_122_90/0.45)] md:-translate-y-2"
                      : "lp-rule"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      <h3 className="text-title font-semibold text-foreground">{t(keys.name)}</h3>
                      <p className="text-label text-muted-foreground">{t(keys.forWho)}</p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full bg-primary-dark px-2 py-0.5 text-caption font-semibold text-white transition-opacity duration-300",
                        on ? "opacity-100" : "opacity-0"
                      )}
                      aria-hidden={!on}
                    >
                      {t("landingFitPick")}
                    </span>
                  </div>

                  <div className="min-h-[64px]" data-testid={`price-${tier.id}`}>
                    {price ? (
                      <p className="flex flex-col">
                        <span className="lp-display text-[44px] leading-none">{formatSignupPrice(price, locale)}</span>
                        <span className="mt-1.5 text-label text-muted-foreground">{t("landingPerMonth")}</span>
                      </p>
                    ) : (
                      <p className="pt-2 text-copy font-medium text-muted-foreground">{t("pricePending")}</p>
                    )}
                  </div>

                  <ul className="flex flex-col gap-2.5">
                    {limitLines(tier).map((line, i) => (
                      <li
                        key={line}
                        className={cn("text-copy", i === 0 ? "font-semibold text-foreground" : "text-foreground/80")}
                      >
                        {line}
                      </li>
                    ))}
                    <li className="text-label text-muted-foreground">{t("includedAll")}</li>
                  </ul>

                  <Link
                    href={`${BOTS_ROUTES.signup}?plan=${tier.id}`}
                    className={cn(
                      "mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 text-copy font-semibold no-underline transition-colors",
                      on
                        ? "bg-primary-dark text-white hover:bg-primary-dark/90"
                        : "border border-input text-foreground hover:bg-muted"
                    )}
                  >
                    {t("landingCta")}
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </article>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function Slider({
  id,
  label,
  value,
  index,
  max,
  onChange,
}: {
  id: string
  label: string
  value: string
  index: number
  max: number
  onChange: (i: number) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-label text-muted-foreground">
          {label}
        </label>
        <span className="lp-display text-[22px] tabular-nums text-foreground">{value}</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={1}
        value={index}
        aria-valuetext={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="lp-range w-full cursor-pointer"
        style={{ ["--lp-fill" as string]: `${max ? (index / max) * 100 : 0}%` }}
      />
    </div>
  )
}
