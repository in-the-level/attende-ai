"use client"

import { UserAdd } from "iconsax-react"
import { X } from "lucide-react"
import { useMemo } from "react"
import { cn } from "@/lib/utils"
import type { CalendarMember } from "lib/attende/calendar/types"
import { AddPeoplePopover } from "../panel/AddPeoplePopover"
import { PersonAvatar } from "../panel/PersonAvatar"
import { useAgendaT } from "../useAgendaT"
import { FIELD_BUTTON_CLASS, FieldLabel } from "./fields"

type Props = {
  /** Workspace people that can be invited. */
  members: CalendarMember[]
  selected: string[]
  onChange: (ids: string[]) => void
  /** Show the people as chips only: no picker, no remove buttons (an existing event's people). */
  readOnly?: boolean
}

/** Team members of the event: chips with avatars, plus a searchable "Add people" picker (pick again to remove). */
export function PeopleField({ members, selected, onChange, readOnly = false }: Props) {
  const { t } = useAgendaT()
  const added = useMemo(() => new Set(selected), [selected])
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  // Ids of people no longer in the workspace stay in the selection (sent back untouched) but are not shown.
  const chips = selected.map((id) => byId.get(id)).filter((m): m is CalendarMember => Boolean(m))
  const remove = (id: string) => onChange(selected.filter((i) => i !== id))

  return (
    <div className="flex flex-col gap-2">
      <FieldLabel>{t("agendaFieldMembers")}</FieldLabel>
      {!readOnly && (
        <AddPeoplePopover
          inline
          people={members}
          added={added}
          onPick={(person) => (added.has(person.id) ? remove(person.id) : onChange([...selected, person.id]))}
          trigger={
            <button type="button" className={cn(FIELD_BUTTON_CLASS, "h-10 w-full text-neutral-500")}>
              <UserAdd size={16} aria-hidden />
              {t("agendaPeopleAdd")}
            </button>
          }
        />
      )}
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chips.map((m) => (
            <li
              key={m.id}
              className={cn(
                "flex h-8 max-w-full items-center gap-1.5 rounded-full border border-neutral-50 bg-white pl-1 text-body-13 text-neutral-800",
                readOnly ? "pr-3" : "pr-1"
              )}
            >
              <PersonAvatar person={m} />
              <span className="truncate">{m.name || m.email}</span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => remove(m.id)}
                  aria-label={t("agendaPeopleRemove", { name: m.name || m.email })}
                  className="flex size-6 shrink-0 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-10 hover:text-neutral-700"
                >
                  <X size={12} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
