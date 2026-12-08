"use client"

import { useCallback, useEffect, useState } from "react"
import { loadPeople, type PeopleSelection, savePeople } from "lib/attende/calendar/peopleStore"

const EMPTY: PeopleSelection = { pinned: [], shown: [] }

/**
 * The People tab's selection, saved per user (`peopleStore`). `userKey` null = the session is not known
 * yet: nothing is read. Storage is read in an effect (it is empty on the server), so `loaded` turns true
 * one render later.
 */
export function usePeopleSelection(userKey: string | null) {
  const [state, setState] = useState<{ key: string | null; selection: PeopleSelection }>({ key: null, selection: EMPTY })

  useEffect(() => {
    if (userKey) setState({ key: userKey, selection: loadPeople(userKey) })
  }, [userKey])

  const loaded = userKey !== null && state.key === userKey
  const selection = loaded ? state.selection : EMPTY

  const update = useCallback(
    (next: PeopleSelection) => {
      if (!userKey) return
      setState({ key: userKey, selection: savePeople(userKey, next) })
    },
    [userKey]
  )

  return { selection, loaded, update }
}
