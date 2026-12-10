"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { AttendeTranslationKey, useAttendeT } from "components/bots-app/nav/useAttendeT"
import { AgendaScene, HandoffScene, KnowledgeScene, ReplyScene } from "../mockups/scenes"
import { useInView } from "../motion"
import { Reveal } from "../Reveal"

const ITEMS: { title: AttendeTranslationKey; body: AttendeTranslationKey; Scene: typeof ReplyScene }[] = [
  { title: "landingReplyTitle", body: "landingReplyBody", Scene: ReplyScene },
  { title: "landingKnowTitle", body: "landingKnowBody", Scene: KnowledgeScene },
  { title: "landingBookTitle", body: "landingBookBody", Scene: AgendaScene },
  { title: "landingHandTitle", body: "landingHandBody", Scene: HandoffScene },
]

/**
 * Desktop: the copy scrolls, the screen stays pinned and changes with the item in the middle of the viewport.
 * Phones: each item is followed by its own screen.
 */
export function WhatItDoes() {
  const { t } = useAttendeT()
  const [active, setActive] = useState(0)
  const items = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index))
        }
      },
      { rootMargin: "-40% 0px -40% 0px" }
    )
    items.current.forEach((node) => node && observer.observe(node))
    return () => observer.disconnect()
  }, [])

  const Pinned = ITEMS[active]!.Scene

  return (
    <section
      id="o-que-faz"
      aria-labelledby="lp-what"
      className="lp-rule scroll-mt-20 border-t px-4 py-24 sm:px-6 lg:py-32"
    >
      <div className="mx-auto w-full max-w-[1200px]">
        <Reveal className="flex max-w-3xl flex-col gap-4">
          <p className="text-label font-semibold text-primary-dark">{t("landingWhatEyebrow")}</p>
          <h2 id="lp-what" className="lp-display text-[36px] sm:text-[52px]">
            {t("landingWhatTitle")}
          </h2>
        </Reveal>

        <div className="mt-8 grid grid-cols-1 gap-16 lg:mt-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <ol className="flex flex-col gap-16 lg:gap-0">
            {ITEMS.map((item, index) => (
              <li key={item.title} className="flex flex-col gap-6 lg:min-h-[64vh] lg:justify-center">
                <div
                  ref={(node) => {
                    items.current[index] = node
                  }}
                  data-index={index}
                  className={cn(
                    "flex flex-col gap-3 transition-opacity duration-500",
                    index === active ? "lg:opacity-100" : "lg:opacity-30"
                  )}
                >
                  <span className="lp-display text-[15px] tabular-nums text-primary-dark">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-[26px] font-semibold leading-tight tracking-tight text-foreground sm:text-[30px]">
                    {t(item.title)}
                  </h3>
                  <p className="max-w-md text-lead text-muted-foreground">{t(item.body)}</p>
                </div>
                <InlineScene Scene={item.Scene} />
              </li>
            ))}
          </ol>
          <div className="hidden lg:block">
            <figure aria-label={t(ITEMS[active]!.title)} className="sticky top-[calc(50vh-210px)]">
              <div key={active} className="lp-rise">
                <Pinned playing />
              </div>
            </figure>
          </div>
        </div>
      </div>
    </section>
  )
}

function InlineScene({ Scene }: { Scene: typeof ReplyScene }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.3)
  return (
    <div ref={ref} className="lg:hidden" aria-hidden>
      <Scene playing={inView} />
    </div>
  )
}
