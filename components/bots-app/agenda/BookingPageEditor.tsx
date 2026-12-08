"use client"

import { useEffect, useState } from "react"
import { getProjectsAction } from "actions/projects/getProjects"
import type { IProject } from "app/_types/Project"
import { StagePicker } from "components/automations/bot/BotInspectorControls"
import { useBotLookups } from "components/automations/bot/useBotLookups"
import { useAutomationsT } from "components/automations/ui/useAutomationsT"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "components/ui/dialog"
import { EMPTY_STAGE, type StageSelection } from "lib/automations/botStage"
import { locationError } from "lib/attende/calendar/model"
import type { AgendaBookingPage, BookingPageInput, CalendarLocation, CalendarMember } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { projectHasCrmBoard } from "lib/utils/projectType"
import { actionClass } from "../ui/actionStyles"
import { LocationField } from "./LocationField"
import { useAgendaT } from "./useAgendaT"
import { Availability, DEFAULT_AVAILABILITY, hoursError, WeeklyHoursEditor } from "./WeeklyHoursEditor"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** `null` creates a page. */
  page: AgendaBookingPage | null
  members: CalendarMember[]
  /** Resolves to a translation key of the error, or `null` on success. */
  onSave: (input: BookingPageInput, id?: string) => Promise<AgendaTranslationKey | null>
}

const INPUT = "h-10 w-full rounded-lg border border-neutral-100 bg-white px-3 text-body-14 text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
const LABEL = "mb-1 block text-body-13 font-medium text-neutral-700"

export function BookingPageEditor(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto rounded-3xl border-neutral-border bg-white p-5 sm:p-7">
        <Body key={props.page?.id ?? "new"} {...props} />
      </DialogContent>
    </Dialog>
  )
}

const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}
const isZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone })
    return true
  } catch {
    return false
  }
}
const zones = (): string[] => {
  const fn = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf
  try {
    return fn ? fn("timeZone") : []
  } catch {
    return []
  }
}
/** A whole number from a text field, or `null` when it is not one. Blank reads as `blank`. */
const wholeNumber = (raw: string, blank: number | null): number | null => (raw.trim() === "" ? blank : /^\d+$/.test(raw.trim()) ? Number(raw) : null)

function Body({ onOpenChange, page, members, onSave }: Props) {
  const { t } = useAgendaT()
  const { t: tAuto } = useAutomationsT()
  const lookups = useBotLookups("")
  const [projects, setProjects] = useState<IProject[]>([])
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errorKey, setErrorKey] = useState<AgendaTranslationKey | null>(null)

  const [title, setTitle] = useState(page?.title ?? "")
  const [duration, setDuration] = useState(String(page?.durationMinutes ?? 30))
  const [timezone, setTimezone] = useState(page?.timezone ?? browserZone())
  const [availability, setAvailability] = useState<Availability>(page?.availability ?? DEFAULT_AVAILABILITY)
  const [buffer, setBuffer] = useState(String(page?.bufferMinutes ?? 0))
  const [advance, setAdvance] = useState(String(page?.maxAdvance?.value ?? 30))
  const [limit, setLimit] = useState(page?.maxBookingsPerDay ? String(page.maxBookingsPerDay) : "")
  const [location, setLocation] = useState<CalendarLocation | null>(page?.location ?? { kind: "jsynq_video" })
  const [ownerId, setOwnerId] = useState(page?.ownerId ?? "")
  // JSYNQ drops the owner from the extra members; never list or send them there.
  const [memberIds, setMemberIds] = useState<string[]>(page?.memberIds.filter((id) => id !== page.ownerId) ?? [])
  const [stage, setStage] = useState<StageSelection>(page?.crm ?? EMPTY_STAGE)

  useEffect(() => {
    let live = true
    void getProjectsAction({ limit: 100, archieved: false }).then((res) => {
      if (live && res.success) setProjects(res.data.filter((p) => projectHasCrmBoard(p)))
    })
    return () => {
      live = false
    }
  }, [])

  const crmComplete = Boolean(stage.projectId && stage.boardId && stage.columnId)
  const crmStarted = Boolean(stage.projectId || stage.boardId || stage.columnId)

  const validate = (): AgendaTranslationKey | null => {
    if (!title.trim()) return "agendaTitleRequired"
    const d = wholeNumber(duration, null)
    if (d === null || d < 5 || d > 1440) return "agendaPageDurationInvalid"
    if (!isZone(timezone)) return "agendaPageTimezoneInvalid"
    if (hoursError(availability)) return null // shown inline by the hours editor
    if (wholeNumber(buffer, 0) === null || wholeNumber(advance, null) === null || wholeNumber(limit, null) === 0 || (limit.trim() !== "" && wholeNumber(limit, null) === null)) return "agendaPageNumberInvalid"
    if (!location) return "agendaPageLocationRequired"
    if (locationError(location)) return null // shown inline by the location field
    if (crmStarted && !crmComplete) return "agendaPageCrmIncomplete"
    return null
  }

  const submit = async () => {
    setSubmitted(true)
    setErrorKey(null)
    if (hoursError(availability) || !location || locationError(location)) {
      if (!location) setErrorKey("agendaPageLocationRequired")
      return
    }
    const invalid = validate()
    if (invalid) return setErrorKey(invalid)
    const input: BookingPageInput = {
      title: title.trim(),
      durationMinutes: Number(duration),
      timezone,
      availability,
      bufferMinutes: wholeNumber(buffer, 0) ?? 0,
      maxBookingsPerDay: wholeNumber(limit, null),
      maxAdvance: { value: Number(advance), unit: "days" },
      location,
      memberIds: memberIds.filter((id) => id !== ownerId),
      ...(ownerId ? { ownerId } : {}),
      // Editing: `null` clears an existing lead target. Creating: leave it out.
      ...(crmComplete ? { crm: { projectId: stage.projectId, boardId: stage.boardId, columnId: stage.columnId } } : page ? { crm: null } : {}),
    }
    setBusy(true)
    const err = await onSave(input, page?.id)
    setBusy(false)
    if (err) setErrorKey(err)
    else onOpenChange(false)
  }

  const toggleMember = (id: string) => setMemberIds((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]))
  const extras = members.filter((m) => m.id !== ownerId)
  const tzList = zones()

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className="flex flex-col gap-4"
    >
      <DialogHeader>
        <DialogTitle className="text-body-18 text-neutral-900">{page ? t("agendaPageEditorEditTitle") : t("agendaPageEditorNewTitle")}</DialogTitle>
        <DialogDescription className="sr-only">{t("agendaPageEditorDescription")}</DialogDescription>
      </DialogHeader>

      <div>
        <label htmlFor="bp-title" className={LABEL}>
          {t("agendaPageName")}
        </label>
        <input id="bp-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} className={INPUT} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="bp-duration" className={LABEL}>
            {t("agendaPageDuration")}
          </label>
          <input id="bp-duration" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} className={INPUT} />
        </div>
        <div>
          <label htmlFor="bp-tz" className={LABEL}>
            {t("agendaPageTimezone")}
          </label>
          <input id="bp-tz" list="bp-tz-list" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={INPUT} />
          <datalist id="bp-tz-list">
            {tzList.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
        </div>
      </div>

      <WeeklyHoursEditor value={availability} onChange={setAvailability} t={t} showError={submitted} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="bp-buffer" className={LABEL}>
            {t("agendaPageBuffer")}
          </label>
          <input id="bp-buffer" inputMode="numeric" value={buffer} onChange={(e) => setBuffer(e.target.value)} className={INPUT} />
        </div>
        <div>
          <label htmlFor="bp-advance" className={LABEL}>
            {t("agendaPageMaxAdvance")}
          </label>
          <input id="bp-advance" inputMode="numeric" value={advance} onChange={(e) => setAdvance(e.target.value)} className={INPUT} />
        </div>
        <div>
          <label htmlFor="bp-limit" className={LABEL}>
            {t("agendaPageDailyLimit")}
          </label>
          <input id="bp-limit" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value)} className={INPUT} />
        </div>
      </div>

      <LocationField value={location} onChange={setLocation} t={t} showError={submitted} />

      <div>
        <label htmlFor="bp-owner" className={LABEL}>
          {t("agendaPageOwner")}
        </label>
        <select id="bp-owner" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className={INPUT}>
          <option value="">{t("agendaPageOwnerMe")}</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name || m.email}
            </option>
          ))}
        </select>
      </div>
      {extras.length > 0 && (
        <fieldset>
          <legend className={LABEL}>{t("agendaPageMembers")}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {extras.map((m) => (
              <label key={m.id} className="flex items-center gap-2 text-body-14 text-neutral-800">
                <input type="checkbox" checked={memberIds.includes(m.id)} onChange={() => toggleMember(m.id)} />
                {m.name || m.email}
              </label>
            ))}
          </div>
          <p className="mt-1 text-body-13 text-neutral-500">{t("agendaPageMembersHint")}</p>
        </fieldset>
      )}
      <p className="text-body-13 text-neutral-500">{t("agendaPageNoRotation")}</p>

      <div>
        <span className={LABEL}>{t("agendaPageCrm")}</span>
        <StagePicker value={stage} projects={projects} lookups={lookups} onChange={setStage} t={tAuto} />
        <p className="mt-1 text-body-13 text-neutral-500">{t("agendaPageCrmHint")}</p>
        {crmStarted && (
          <button type="button" onClick={() => setStage(EMPTY_STAGE)} className={actionClass({ variant: "ghost", size: "sm", className: "mt-1" })}>
            {t("agendaPageCrmClear")}
          </button>
        )}
      </div>

      {errorKey && (
        <p role="alert" className="text-body-14 text-error-dark">
          {t(errorKey)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => onOpenChange(false)} className={actionClass({ variant: "secondary", size: "md" })}>
          {t("agendaClose")}
        </button>
        <button type="submit" disabled={busy} className={actionClass({ variant: "primary", size: "md" })}>
          {busy ? t("agendaSaving") : t("agendaSave")}
        </button>
      </div>
    </form>
  )
}
