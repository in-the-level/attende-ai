"use client"

import { CloseCircle, UserAdd } from "iconsax-react"
import { memo, useMemo } from "react"
import { showToast } from "app/utils/showToast"
import { colleagueColor } from "lib/attende/calendar/colleagueColors"
import {
  hidePerson,
  MAX_PINNED,
  MAX_SHOWN,
  type PeopleSelection,
  pinPerson,
  showPerson,
  unpinPerson,
} from "lib/attende/calendar/peopleStore"
import type { CalendarMember } from "lib/attende/calendar/types"
import { AddPeoplePopover } from "./AddPeoplePopover"
import { PersonAvatar } from "./PersonAvatar"
import { useAgendaT } from "../useAgendaT"

export type PeopleTabMe = Omit<CalendarMember, "id"> & { id: string | null }

export type PeopleTabProps = {
  /** Me (always on the grid); `id` null when the session has no user id. Null while the session is unknown. */
  me: PeopleTabMe | null
  /** The workspace's members (`loadAgendaMembersAction`); "me" is left out of the list and the search. */
  members: CalendarMember[]
  selection: PeopleSelection
  onChange: (next: PeopleSelection) => void
}

/** Box colour for "Me" when the session has no id (no colleague colour to derive). */
const NO_ID_COLOR = "#6B6A80"

function CheckSquare({ color, on }: { color: string; on: boolean }) {
  return (
    <span
      aria-hidden
      className="flex size-[18px] shrink-0 items-center justify-center rounded border-2"
      style={{ borderColor: color, backgroundColor: on ? color : "transparent" }}
    >
      {on && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="4">
          <path d="m5 12 5 5 9-10" />
        </svg>
      )}
    </span>
  )
}

/**
 * "People" tab: me first (always shown), then the colleagues I added. Each row's box shows them on the
 * grid (at most 20 at once); "Add people" searches the workspace (at most 50 in the list).
 */
function PeopleTabImpl({ me, members, selection, onChange }: PeopleTabProps) {
  const { t } = useAgendaT()
  const meId = me?.id ?? null

  const people = useMemo(() => members.filter((m) => m.id !== meId), [members, meId])
  const byId = useMemo(() => new Map(people.map((m) => [m.id, m])), [people])
  // Someone who left the workspace stays saved but is not listed.
  const pinnedRows = useMemo(() => selection.pinned.map((id) => byId.get(id)).filter((m): m is CalendarMember => Boolean(m)), [selection.pinned, byId])
  const shownSet = useMemo(() => new Set(selection.shown), [selection.shown])
  const added = useMemo(() => new Set(selection.pinned), [selection.pinned])
  const atShownCap = selection.shown.length >= MAX_SHOWN

  const shownLimit = () => showToast("info", t("agendaPeopleShownLimit", { n: MAX_SHOWN }))

  const toggle = (id: string) => {
    if (shownSet.has(id)) return onChange(hidePerson(selection, id))
    if (atShownCap) return shownLimit()
    onChange(showPerson(selection, id))
  }

  const pick = (person: CalendarMember) => {
    let next = selection
    if (!next.pinned.includes(person.id)) {
      if (next.pinned.length >= MAX_PINNED) return showToast("info", t("agendaPeoplePinLimit", { n: MAX_PINNED }))
      next = pinPerson(next, person.id)
    }
    if (!next.shown.includes(person.id)) {
      if (next.shown.length >= MAX_SHOWN) shownLimit()
      else next = showPerson(next, person.id)
    }
    if (next !== selection) onChange(next)
  }

  const nameBlock = (title: string, subtitle: string) => (
    <span className="flex min-w-0 flex-col">
      <span className="truncate text-body-13 text-neutral-800">{title}</span>
      {subtitle && <span className="truncate text-body-11 text-neutral-400">{subtitle}</span>}
    </span>
  )

  return (
    <div className="flex flex-col gap-3">
      <AddPeoplePopover
        people={people}
        added={added}
        onPick={pick}
        trigger={
          <button
            type="button"
            className="flex h-9 w-full items-center justify-center gap-1.5 rounded border border-primary-light bg-white px-2.5 text-body-13 font-semibold text-primary-dark transition-colors hover:bg-primary-clean"
          >
            <UserAdd size={16} className="shrink-0" aria-hidden />
            <span className="truncate">{t("agendaPeopleAdd")}</span>
          </button>
        }
      />

      <ul aria-label={t("agendaPanelTabPeople")} className="flex flex-col gap-px">
        {me && (
          <li className="flex min-h-10 items-center gap-2 rounded-md px-1.5">
            <span
              role="checkbox"
              aria-checked
              aria-disabled
              aria-label={t("agendaPeopleShow", { name: t("agendaPeopleMe") })}
              className="flex min-w-0 flex-1 items-center gap-2 py-1"
            >
              <CheckSquare color={me.id ? colleagueColor(me.id) : NO_ID_COLOR} on />
              <PersonAvatar person={me} />
              {nameBlock(t("agendaPeopleMe"), me.name || me.email)}
            </span>
          </li>
        )}
        {pinnedRows.map((person) => {
          const name = person.name || person.email
          const shown = shownSet.has(person.id)
          return (
            <li key={person.id} className="flex min-h-10 items-center gap-2 rounded-md px-1.5 hover:bg-white/70">
              <button
                type="button"
                role="checkbox"
                aria-checked={shown}
                aria-label={t("agendaPeopleShow", { name })}
                onClick={() => toggle(person.id)}
                className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left"
              >
                <CheckSquare color={colleagueColor(person.id)} on={shown} />
                <PersonAvatar person={person} />
                {nameBlock(name, person.name ? person.email : "")}
              </button>
              <button
                type="button"
                aria-label={t("agendaPeopleRemove", { name })}
                title={t("agendaPeopleRemove", { name })}
                onClick={() => onChange(unpinPerson(selection, person.id))}
                className="flex size-7 shrink-0 items-center justify-center rounded text-neutral-100 hover:text-neutral-500"
              >
                <CloseCircle size={16} aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>

      {pinnedRows.length === 0 && <p className="px-1 text-body-12 text-neutral-400">{t("agendaPeopleEmpty")}</p>}
      {atShownCap && (
        <p role="status" className="px-1 text-body-11 text-neutral-500">
          {t("agendaPeopleShownLimit", { n: MAX_SHOWN })}
        </p>
      )}
    </div>
  )
}

export const PeopleTab = memo(PeopleTabImpl)
