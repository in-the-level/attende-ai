"use client"

import { Kanban, Profile2User } from "iconsax-react"
import type { IProject } from "app/_types/Project"
import { StagePicker } from "components/automations/bot/BotInspectorControls"
import type { useBotLookups } from "components/automations/bot/useBotLookups"
import type { useAutomationsT } from "components/automations/ui/useAutomationsT"
import { Switch } from "components/ui/switch"
import { EMPTY_STAGE } from "lib/automations/botStage"
import type { CalendarMember } from "lib/attende/calendar/types"
import { actionClass } from "../../ui/actionStyles"
import { LocationField } from "../LocationField"
import { PersonAvatar } from "../panel/PersonAvatar"
import { useAgendaT } from "../useAgendaT"
import { BookingCollapsibleSection } from "./BookingCollapsibleSection"
import { CompactSelect } from "./BookingPageStep1"
import { type BookingDraft, MAX_PAGE_MEMBERS } from "./draft"

type Props = {
  draft: BookingDraft
  onChange: (patch: Partial<BookingDraft>) => void
  members: CalendarMember[]
  /** Projects with a CRM board, for the lead stage picker. */
  projects: IProject[]
  lookups: ReturnType<typeof useBotLookups>
  tAuto: ReturnType<typeof useAutomationsT>["t"]
  /** After "Save" was pressed: show the location problems inline. */
  showErrors: boolean
}

/** Step 2: location, hosts, CRM stage and whether the page takes bookings. */
export function BookingPageStep2({ draft, onChange, members, projects, lookups, tAuto, showErrors }: Props) {
  const { t } = useAgendaT()
  const extras = members.filter((m) => m.id !== draft.ownerId)
  const picked = draft.memberIds.filter((id) => id !== draft.ownerId)
  const full = picked.length >= MAX_PAGE_MEMBERS
  const toggleMember = (id: string) => onChange({ memberIds: draft.memberIds.includes(id) ? draft.memberIds.filter((x) => x !== id) : [...draft.memberIds, id] })
  const crmStarted = Boolean(draft.stage.projectId || draft.stage.boardId || draft.stage.columnId)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-w-0 flex-col">
        <p className="truncate text-body-16 font-semibold text-neutral-900">{draft.title}</p>
        <p className="text-body-14 text-neutral-500">{Number.isFinite(draft.durationMinutes) ? t("agendaPageMinutes", { count: draft.durationMinutes }) : null}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <LocationField value={draft.location} onChange={(location) => onChange({ location })} t={t} showError={showErrors} />
        <p className="text-body-12 text-neutral-500">{t("agendaPageLocationHint")}</p>
      </div>

      <div className="h-px w-full bg-neutral-50" />

      <BookingCollapsibleSection icon={<Profile2User size={20} />} title={t("agendaPageHostsTitle")} hint={t("agendaPageHostsHint")}>
        <div className="flex flex-col gap-1">
          <label htmlFor="bp-owner" className="text-body-12 font-semibold text-neutral-700">
            {t("agendaPageOwner")}
          </label>
          <CompactSelect id="bp-owner" value={draft.ownerId} onChange={(e) => onChange({ ownerId: e.target.value })}>
            <option value="">{t("agendaPageOwnerMe")}</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name || m.email}
              </option>
            ))}
          </CompactSelect>
        </div>
        {extras.length > 0 && (
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-body-12 font-semibold text-neutral-700">{t("agendaPageMembers")}</legend>
            <div className="flex max-h-48 flex-col overflow-y-auto rounded border border-neutral-50">
              {extras.map((m) => {
                const checked = draft.memberIds.includes(m.id)
                return (
                  <label key={m.id} className="flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-body-13 text-neutral-800 hover:bg-neutral-10 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
                    <input type="checkbox" checked={checked} disabled={!checked && full} onChange={() => toggleMember(m.id)} className="size-4 accent-primary" />
                    <PersonAvatar person={m} />
                    <span className="truncate">{m.name || m.email}</span>
                  </label>
                )
              })}
            </div>
            <p className="text-body-12 text-neutral-500">{t("agendaPageMembersHint")}</p>
            <p className="text-body-12 text-neutral-500">{t("agendaPageMembersMax")}</p>
          </fieldset>
        )}
        <p className="text-body-12 text-neutral-500">{t("agendaPageNoRotation")}</p>
      </BookingCollapsibleSection>

      <div className="h-px w-full bg-neutral-50" />

      <BookingCollapsibleSection icon={<Kanban size={20} />} title={t("agendaPageCrmTitle")} hint={t("agendaPageCrmHint")}>
        <div className="flex flex-col gap-1">
          <span className="text-body-12 font-semibold text-neutral-700">{t("agendaPageCrm")}</span>
          <StagePicker value={draft.stage} projects={projects} lookups={lookups} onChange={(stage) => onChange({ stage })} t={tAuto} />
          {crmStarted && (
            <button type="button" onClick={() => onChange({ stage: EMPTY_STAGE })} className={actionClass({ variant: "ghost", size: "sm", className: "mt-1 self-start" })}>
              {t("agendaPageCrmClear")}
            </button>
          )}
        </div>
      </BookingCollapsibleSection>

      <div className="h-px w-full bg-neutral-50" />

      <div className="flex items-center gap-4">
        <div className="flex flex-1 flex-col">
          <p id="bp-active-title" className="text-body-14 font-semibold text-neutral-800">
            {t("agendaPageActiveTitle")}
          </p>
          <p className="text-body-12 text-neutral-500">{t("agendaPageActiveHint")}</p>
        </div>
        <Switch checked={draft.isActive} onCheckedChange={(isActive) => onChange({ isActive })} aria-labelledby="bp-active-title" />
      </div>
    </div>
  )
}
