"use client"

import { type RefObject, useEffect, useRef, useState } from "react"

/** True when the user asked the system for less motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return
    const query = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setReduced(query.matches)
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])
  return reduced
}

/** Whether the element is (at least `threshold`) on screen. */
export function useInView<T extends Element>(threshold = 0.25): [RefObject<T>, boolean] {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), { threshold })
    observer.observe(node)
    return () => observer.disconnect()
  }, [threshold])
  return [ref, inView]
}

/**
 * Plays a scripted sequence: returns the index of the current beat (0 … durations.length). Each beat lasts its
 * duration in ms; after the last one it waits `rest` and starts again. It runs only while `playing`; with reduced
 * motion it jumps to the end state and stays there.
 */
export function useTimeline(
  durations: readonly number[],
  { playing, rest = 3200, loop = true }: { playing: boolean; rest?: number; loop?: boolean }
) {
  const reduced = useReducedMotion()
  const [beat, setBeat] = useState(0)
  const last = durations.length

  useEffect(() => {
    if (reduced) {
      setBeat(last)
      return
    }
    if (!playing) return
    const wait = beat < last ? durations[beat]! : loop ? rest : null
    if (wait === null) return
    const timer = window.setTimeout(() => setBeat((current) => (current < last ? current + 1 : 0)), wait)
    return () => window.clearTimeout(timer)
  }, [beat, durations, last, loop, playing, reduced, rest])

  return reduced ? last : beat
}
