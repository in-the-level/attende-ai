export const MAX_PINNED = 50
export const MAX_SHOWN = 20

export type PeopleSelection = { pinned: string[]; shown: string[] }

const EMPTY: PeopleSelection = { pinned: [], shown: [] }

export const peopleStorageKey = (userId: string) => `attende.agenda.people.${userId}`

function clean(value: unknown, cap: number): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((v): v is string => typeof v === "string" && v.length > 0))].slice(0, cap)
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

/** Normalizes a selection: dedupes, caps pinned at 50, keeps only pinned ids in shown, caps shown at 20. */
export function normalizeSelection(value: Partial<PeopleSelection> | null | undefined): PeopleSelection {
  const pinned = clean(value?.pinned, MAX_PINNED)
  // Only pinned people can be shown: filter before capping.
  const shown = clean(Array.isArray(value?.shown) ? value.shown.filter((id) => pinned.includes(id)) : [], MAX_SHOWN)
  return { pinned, shown }
}

/** Reads the saved selection for `userId`; empty on the server, on bad JSON or without storage. */
export function loadPeople(userId: string): PeopleSelection {
  const store = storage()
  if (!store) return { ...EMPTY }
  try {
    const raw = store.getItem(peopleStorageKey(userId))
    return raw ? normalizeSelection(JSON.parse(raw) as Partial<PeopleSelection>) : { ...EMPTY }
  } catch {
    return { ...EMPTY }
  }
}

/** Saves the (capped) selection and returns what was stored. */
export function savePeople(userId: string, selection: Partial<PeopleSelection>): PeopleSelection {
  const next = normalizeSelection(selection)
  try {
    storage()?.setItem(peopleStorageKey(userId), JSON.stringify(next))
  } catch {
    // storage full or blocked: keep the in-memory value
  }
  return next
}

/** Pins `id` (no-op at the cap). Returns the new selection. */
export function pinPerson(current: PeopleSelection, id: string): PeopleSelection {
  if (current.pinned.includes(id) || current.pinned.length >= MAX_PINNED) return current
  return { ...current, pinned: [...current.pinned, id] }
}

/** Unpins `id` and hides it too. */
export function unpinPerson(current: PeopleSelection, id: string): PeopleSelection {
  return { pinned: current.pinned.filter((p) => p !== id), shown: current.shown.filter((p) => p !== id) }
}

/** Shows `id` on the grid (no-op at the cap of 20). */
export function showPerson(current: PeopleSelection, id: string): PeopleSelection {
  if (!current.pinned.includes(id) || current.shown.includes(id) || current.shown.length >= MAX_SHOWN) return current
  return { ...current, shown: [...current.shown, id] }
}

export function hidePerson(current: PeopleSelection, id: string): PeopleSelection {
  return { ...current, shown: current.shown.filter((p) => p !== id) }
}
