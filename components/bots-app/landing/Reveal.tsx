"use client"

import { type ElementType, type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

type Props = { children: ReactNode; className?: string; delay?: number; as?: ElementType }

/**
 * Fades its content in when it scrolls into view. Server HTML is visible; only elements that start below the fold
 * are hidden on mount, so nothing above the fold flashes and the page reads fine without JavaScript.
 */
export function Reveal({ children, className, delay = 0, as: Tag = "div" }: Props) {
  const ref = useRef<HTMLElement>(null)
  const [state, setState] = useState<"idle" | "hidden" | "shown">("idle")
  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === "undefined") return
    if (node.getBoundingClientRect().top < window.innerHeight * 0.92) return
    setState("hidden")
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setState("shown")
          observer.disconnect()
        }
      },
      { rootMargin: "0px 0px -8% 0px" }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return (
    <Tag
      ref={ref}
      data-state={state}
      className={cn("lp-reveal", className)}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  )
}
