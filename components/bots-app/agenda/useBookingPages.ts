"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { loadBookingPagesAction } from "actions/attende/calendar"
import type { AgendaBookingPage } from "lib/attende/calendar/types"

export type BookingPagesStatus = "idle" | "loading" | "ready" | "error"

/**
 * The workspace's booking pages, loaded the first time the Booking tab asks (`ensureLoaded`). A reload
 * keeps the current list on screen; only the latest request may write state.
 */
export function useBookingPages() {
  const [pages, setPages] = useState<AgendaBookingPage[]>([])
  const [status, setStatus] = useState<BookingPagesStatus>("idle")
  const latest = useRef(0)
  const requested = useRef(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const reload = useCallback(async () => {
    const id = ++latest.current
    requested.current = true
    setStatus((s) => (s === "ready" ? s : "loading"))
    const res = await loadBookingPagesAction().catch(() => ({ success: false as const }))
    if (!alive.current || id !== latest.current) return
    if (res.success) {
      setPages(res.data)
      setStatus("ready")
    } else setStatus("error")
  }, [])

  const ensureLoaded = useCallback(() => {
    if (!requested.current) void reload()
  }, [reload])

  /** Swap in the server's copy of a page (after a toggle), by id. */
  const replacePage = useCallback((next: AgendaBookingPage) => {
    setPages((list) => list.map((p) => (p.id === next.id ? next : p)))
  }, [])

  return { pages, status, ensureLoaded, reload, replacePage }
}
