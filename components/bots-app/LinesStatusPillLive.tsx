"use client"

import { useEffect, useState } from "react"
import { getLinesPillStatusAction } from "lib/bots-app/linesActions"
import { type LinesStatus, LinesStatusPill, type LinesStatusVariant } from "./LinesStatusPill"

const REFRESH_MS = 60_000

/**
 * One poller shared by every mounted pill (the shell shows one in the side menu and one in the phone header), so
 * the status is fetched once per minute however many pills are on screen.
 */
let current: LinesStatus | null = { state: "loading" }
const listeners = new Set<(status: LinesStatus | null) => void>()
let timer: ReturnType<typeof setInterval> | null = null
/** When the server rendered the status (`initial`), the first client load waits for the next poll. */
let seededAt = 0

const publish = (next: LinesStatus | null) => {
  current = next
  listeners.forEach((listener) => listener(next))
}

/**
 * Lets /lines push the status it just loaded, so the side-menu alert and the page never show different health
 * between two polls (both come from the same loader and `pillStatusOf`).
 */
export function publishLinesStatus(next: LinesStatus) {
  publish(next)
}

const load = async () => {
  try {
    publish(await getLinesPillStatusAction())
  } catch {
    publish(null)
  }
}

const onVisible = () => {
  if (document.visibilityState === "visible") void load()
}

function subscribe(listener: (status: LinesStatus | null) => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    if (Date.now() - seededAt > REFRESH_MS) void load()
    timer = setInterval(() => void load(), REFRESH_MS)
    document.addEventListener("visibilitychange", onVisible)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      if (timer) clearInterval(timer)
      timer = null
      document.removeEventListener("visibilitychange", onVisible)
    }
  }
}

type Props = {
  variant?: LinesStatusVariant
  className?: string
  /**
   * Status the server already loaded (streamed in by `LinesStatusPillServer`): shown at once, and the first client
   * poll waits a full interval. `undefined` means "not loaded on the server": the client loads it on mount.
   */
  initial?: LinesStatus | null
}

/**
 * Channels health with live data. Rendered from the server's status when there is one, refreshed every minute and
 * when the tab becomes visible again. If the health cannot be determined (not entitled, backend down) it renders
 * nothing instead of a misleading "all online".
 */
export function LinesStatusPillLive({ variant = "sidebar", className, initial }: Props) {
  const [status, setStatus] = useState<LinesStatus | null>(() => {
    if (initial === undefined) return current
    // Module state is per browser tab; on the server it would be shared between requests, so never write it there.
    if (typeof window === "undefined") return initial
    if (seededAt === 0 || current?.state === "loading") {
      current = initial
      seededAt = Date.now()
    }
    return current
  })
  useEffect(() => subscribe(setStatus), [])
  return status ? <LinesStatusPill status={status} variant={variant} className={className} /> : null
}
