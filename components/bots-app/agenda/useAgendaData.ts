"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { loadAgendaEventsAction } from "actions/attende/calendar"
import type { AgendaEvent } from "lib/attende/calendar/types"

/** After this long a load counts as failed (the user gets "try again"). */
export const AGENDA_LOAD_TIMEOUT_MS = 20_000

export type AgendaDataQuery = {
  from: string
  to: string
  memberIds?: string[]
  /** False holds the automatic load (e.g. until the people filter is known); `reload()` still works. Default true. */
  enabled?: boolean
}

/**
 * Events of `[from, to)` for `memberIds` (none = the API default). Only the latest request may
 * write state: a slower, older response must not overwrite a newer range.
 */
export function useAgendaData({ from, to, memberIds, enabled = true }: AgendaDataQuery) {
  const [events, setEvents] = useState<AgendaEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  // A new array with the same ids must not reload.
  const membersKey = memberIds?.length ? memberIds.join(",") : ""

  const latest = useRef(0)
  const reload = useCallback(async () => {
    const id = ++latest.current
    setLoading(true)
    // A thrown or rejected action counts as a failed load; so does one that takes too long, so the
    // screen offers "try again" instead of spinning forever (a late answer is then ignored).
    let timer: ReturnType<typeof setTimeout> | undefined
    const timedOut = new Promise<{ success: false }>((resolve) => {
      timer = setTimeout(() => resolve({ success: false }), AGENDA_LOAD_TIMEOUT_MS)
    })
    const res = await Promise.race([
      loadAgendaEventsAction(from, to, membersKey ? membersKey.split(",") : undefined).catch(() => ({ success: false as const })),
      timedOut,
    ])
    clearTimeout(timer)
    if (id !== latest.current) return
    setLoading(false)
    setFailed(!res.success)
    if (res.success) setEvents(res.data)
  }, [from, to, membersKey])

  useEffect(() => {
    if (enabled) void reload()
  }, [reload, enabled])

  /** Swap in the server's copy of an event (after a move or an edit), by id. */
  const replaceEvent = useCallback((next: AgendaEvent) => {
    setEvents((current) => current.map((e) => (e.id === next.id ? next : e)))
  }, [])

  return { events, loading, failed, reload, replaceEvent }
}
