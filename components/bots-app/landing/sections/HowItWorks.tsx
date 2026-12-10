"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { AttendeTranslationKey, useAttendeT } from "components/bots-app/nav/useAttendeT"
import { ConnectScene, LiveScene, PickScene } from "../mockups/scenes"
import { useInView, useReducedMotion } from "../motion"
import { Reveal } from "../Reveal"

const STEPS: { title: AttendeTranslationKey; body: AttendeTranslationKey; Scene: typeof ConnectScene }[] = [
  { title: "landingStep1Title", body: "landingStep1Body", Scene: ConnectScene },
  { title: "landingStep2Title", body: "landingStep2Body", Scene: PickScene },
  { title: "landingStep3Title", body: "landingStep3Body", Scene: LiveScene },
]

const STEP_MS = 7500

/** Three steps on the left; the matching screen on the right. Advances by itself while on screen; a click picks. */
export function HowItWorks() {
  const { t } = useAttendeT()
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [ref, inView] = useInView<HTMLDivElement>(0.35)
  const reduced = useReducedMotion()
  const auto = inView && !paused && !reduced

  useEffect(() => {
    if (!auto) return
    const timer = window.setTimeout(() => setActive((i) => (i + 1) % STEPS.length), STEP_MS)
    return () => window.clearTimeout(timer)
  }, [active, auto])

  const Scene = STEPS[active]!.Scene

  return (
    <section id="como-funciona" aria-labelledby="lp-how" className="scroll-mt-20 px-4 py-24 sm:px-6 lg:py-32">
      <div className="mx-auto w-full max-w-[1200px]">
        <Reveal className="flex max-w-3xl flex-col gap-4">
          <p className="text-label font-semibold text-primary-dark">{t("landingHowEyebrow")}</p>
          <h2 id="lp-how" className="lp-display text-[36px] sm:text-[52px]">
            {t("landingHowTitle")}
          </h2>
        </Reveal>

        <div ref={ref} className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <ol className="flex flex-col" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            {STEPS.map((step, index) => {
              const on = index === active
              return (
                <li key={step.title} className="lp-rule border-t last:border-b">
                  <button
                    type="button"
                    onClick={() => setActive(index)}
                    aria-current={on ? "step" : undefined}
                    className="group relative flex w-full gap-5 py-6 text-left"
                  >
                    <span
                      className={cn(
                        "lp-display pt-0.5 text-[15px] tabular-nums transition-colors",
                        on ? "text-primary-dark" : "text-muted-foreground"
                      )}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="flex flex-col gap-2">
                      <span
                        className={cn(
                          "text-[20px] font-semibold tracking-tight transition-colors",
                          on ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
                        )}
                      >
                        {t(step.title)}
                      </span>
                      <span
                        className={cn("lp-collapse", "text-copy leading-relaxed text-muted-foreground")}
                        data-open={on}
                      >
                        <span className="overflow-hidden">
                          <span className="block max-w-md pb-1">{t(step.body)}</span>
                        </span>
                      </span>
                    </span>
                    {on && auto && (
                      <span
                        key={`p-${active}`}
                        className="lp-progress absolute -top-px left-0 h-0.5 w-full bg-primary-dark"
                        style={{ animationDuration: `${STEP_MS}ms` }}
                      />
                    )}
                    {on && !auto && <span className="absolute -top-px left-0 h-0.5 w-full bg-primary-dark" />}
                  </button>
                </li>
              )
            })}
          </ol>

          <figure
            aria-label={`${t("landingStepLabel", { n: active + 1 })}: ${t(STEPS[active]!.title)}`}
            className="relative"
          >
            <div key={active} className="lp-rise">
              <Scene playing={inView} />
            </div>
          </figure>
        </div>
      </div>
    </section>
  )
}
