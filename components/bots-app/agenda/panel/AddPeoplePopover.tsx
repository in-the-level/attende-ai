"use client"

import { TickCircle } from "iconsax-react"
import { type ReactNode, useMemo, useState } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover"
import type { CalendarMember } from "lib/attende/calendar/types"
import { PersonAvatar } from "./PersonAvatar"
import { useAgendaT } from "../useAgendaT"

/** Rows rendered at once: a long workspace is narrowed by the search, never listed whole. */
const MAX_RESULTS = 50

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

/** Members whose name or email contains `query` (accents and case ignored), by name. */
export function searchMembers(members: CalendarMember[], query: string): CalendarMember[] {
  const q = fold(query.trim())
  const hits = q ? members.filter((m) => fold(m.name).includes(q) || fold(m.email).includes(q)) : members
  return [...hits].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email))
}

export type AddPeoplePopoverProps = {
  /** The workspace's people, me excluded. */
  people: CalendarMember[]
  /** Ids already in my list (marked "Added"). */
  added: ReadonlySet<string>
  onPick: (person: CalendarMember) => void
  trigger: ReactNode
  /**
   * Render the list inside the trigger's tree instead of a portal. Needed inside a modal dialog: its
   * scroll lock swallows wheel events on anything portaled outside it, so the list would not scroll.
   */
  inline?: boolean
}

/**
 * "Add people": search the workspace by name or email. Picking someone adds them to my list and shows
 * them on the grid; the popover stays open so several people can be added in a row.
 */
export function AddPeoplePopover({ people, added, onPick, trigger, inline = false }: AddPeoplePopoverProps) {
  const { t } = useAgendaT()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const results = useMemo(() => searchMembers(people, query).slice(0, MAX_RESULTS), [people, query])

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery("")
      }}
    >
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="start" removePortal={inline} className="flex w-[300px] flex-col gap-2 p-2">
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("agendaPeopleSearch")}
          aria-label={t("agendaPeopleSearch")}
          className="h-9 w-full rounded-md border border-neutral-50 bg-white px-2.5 text-body-13 text-neutral-800 outline-none placeholder:text-neutral-400 focus:border-primary-light"
        />
        {results.length === 0 ? (
          <p className="px-1.5 py-3 text-center text-body-12 text-neutral-400">{t("agendaPeopleNoResults")}</p>
        ) : (
          <ul role="listbox" aria-label={t("agendaPeopleAdd")} className="flex max-h-72 flex-col gap-px overflow-y-auto">
            {results.map((person) => {
              const isAdded = added.has(person.id)
              return (
                <li key={person.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isAdded}
                    onClick={() => onPick(person)}
                    className="flex min-h-10 w-full min-w-0 items-center gap-2 rounded-md px-1.5 py-1 text-left hover:bg-neutral-10"
                  >
                    <PersonAvatar person={person} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body-13 text-neutral-800">{person.name || person.email}</span>
                      {person.name && <span className="truncate text-body-11 text-neutral-400">{person.email}</span>}
                    </span>
                    {isAdded && (
                      <span className="flex shrink-0 items-center gap-1 text-body-11 text-primary-dark">
                        <TickCircle size={14} variant="Bold" aria-hidden />
                        {t("agendaPeopleAdded")}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
