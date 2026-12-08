"use client"

import { Calendar1, Link2, Location, Profile, Profile2User, Sms, Video } from "iconsax-react"
import { X } from "lucide-react"
import { type ReactNode, useEffect, useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import { colleagueColor } from "lib/attende/calendar/colleagueColors"
import { addDays, allDayDate, eventEnd, eventStart, fromInputs, locationError, toDateInput, toTimeInput } from "lib/attende/calendar/model"
import type { AgendaEvent, AgendaEventInput, CalendarLocation, CalendarMember } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "components/ui/alert-dialog"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "components/ui/dialog"
import { actionClass } from "../ui/actionStyles"
import { FIELD_INPUT_CLASS, FieldLabel } from "./event/fields"
import { GuestEmailsField } from "./event/GuestEmailsField"
import { PeopleField } from "./event/PeopleField"
import { addEmails, isEmail } from "./event/time"
import { WhenFields } from "./event/WhenFields"
import { LocationField } from "./LocationField"
import { PersonAvatar } from "./panel/PersonAvatar"
import { useAgendaT } from "./useAgendaT"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** `null` creates a new event; otherwise the details of that event (edit/cancel only when `editable`). */
  event: AgendaEvent | null
  initialStart?: Date
  /** A new event's end (a range picked on the grid); defaults to one hour after the start. */
  initialEnd?: Date
  initialAllDay?: boolean
  /** A new event's members, preselected (a free-for-everyone slot of the "By person" view). */
  initialMemberIds?: string[]
  members: CalendarMember[]
  /** Resolves to a translation key of the error, or `null` on success. */
  onSave: (input: AgendaEventInput, id?: string) => Promise<AgendaTranslationKey | null>
  onCancelEvent: (id: string) => Promise<AgendaTranslationKey | null>
}

const MINUTE = 60_000
/** Busy-only blocks (someone else's private event) are grey, whatever their owner's color. */
const BUSY_COLOR = "#A3A3A3"

export function EventDialog(props: Props) {
  const { open, onOpenChange, event } = props
  // Radix unmounts the content on close, so the body resets its own state every time the dialog opens.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* No overflow-hidden: the people list renders inside the dialog (see AddPeoplePopover `inline`) and may reach past its edge. */}
      <DialogContent
        hideCloseButton
        className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] flex-col gap-0 rounded-lg border-neutral-border bg-white p-0 pt-0 shadow-[0_20px_25px_-5px_rgba(23,22,30,0.10),0_8px_10px_-6px_rgba(23,22,30,0.08)] sm:max-w-[560px]"
      >
        <Body key={event?.id ?? "new"} {...props} />
      </DialogContent>
    </Dialog>
  )
}

/** Top bar: the dialog's title (`children`) and the close button. */
function HeaderBar({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const { t } = useAgendaT()
  return (
    <div className="flex items-start justify-between gap-2 pb-1 pl-6 pr-4 pt-4">
      <div className="min-w-0 flex-1 pt-2">{children}</div>
      <button type="button" onClick={onClose} aria-label={t("agendaClose")} className="flex size-10 shrink-0 items-center justify-center rounded text-neutral-500 hover:bg-neutral-10">
        <X size={16} aria-hidden />
      </button>
    </div>
  )
}

/** One line of the read-only view: an icon and its content. */
function DetailRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3 text-body-14 text-neutral-700">
      <span className="flex h-6 shrink-0 items-center text-neutral-400">{icon}</span>
      <div className="min-w-0 flex-1 py-0.5">{children}</div>
    </div>
  )
}

function Body({ onOpenChange, event, initialStart, initialEnd, initialAllDay, initialMemberIds, members, onSave, onCancelEvent }: Props) {
  const { t, language } = useAgendaT()
  const [editing, setEditing] = useState(event === null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errorKey, setErrorKey] = useState<AgendaTranslationKey | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const start0 = event ? (event.allDay ? allDayDate(event) : eventStart(event)) : (initialStart ?? new Date())
  const end0 = event ? eventEnd(event) : initialEnd && initialEnd.getTime() > start0.getTime() ? initialEnd : new Date(start0.getTime() + 60 * MINUTE)
  const [title, setTitle] = useState(event?.title ?? "")
  const [date, setDate] = useState(toDateInput(start0))
  const [endDate, setEndDate] = useState(toDateInput(end0))
  const [startTime, setStartTime] = useState(toTimeInput(start0))
  const [endTime, setEndTime] = useState(toTimeInput(end0))
  const [allDay, setAllDay] = useState(event?.allDay ?? initialAllDay ?? false)
  const [location, setLocation] = useState<CalendarLocation | null>(event?.location ?? null)
  // AgendaEvent carries no description, so an edit starts blank: only text the user typed is sent; blank keeps the stored one.
  const [description, setDescription] = useState("")
  const [descriptionTouched, setDescriptionTouched] = useState(false)
  const [guests, setGuests] = useState<string[]>([])
  const [guestDraft, setGuestDraft] = useState("")
  // A new event starts from the picked slot's people. An edit shows the event's people read-only: `event.memberIds`
  // (owner + whoever sees it) is not the invitee list, and sending it would overwrite the invitees.
  const [memberIds, setMemberIds] = useState<string[]>(() => (event ? [] : (initialMemberIds ?? [])))
  const eventPeople = useMemo(() => (event ? event.memberIds.filter((id) => id !== event.ownerId) : []), [event])
  const [fieldError, setFieldError] = useState<AgendaTranslationKey | null>(null)

  useEffect(() => setErrorKey(null), [editing])

  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  const close = () => onOpenChange(false)
  const hadVideo = event?.location?.kind === "jsynq_video"
  const allowVideo = event === null || hadVideo
  const when = new Intl.DateTimeFormat(language === "portuguese" ? "pt-BR" : language === "spanish" ? "es" : "en", { dateStyle: "full", ...(event?.allDay ? {} : { timeStyle: "short" }) })

  // Moving the start date moves the end date with it, so a multi-day event keeps its length.
  const changeDate = (next: string) => {
    if (next && date && endDate) {
      const delta = Math.round((fromInputs(next, "12:00").getTime() - fromInputs(date, "12:00").getTime()) / 86_400_000)
      setEndDate(toDateInput(addDays(fromInputs(endDate, "12:00"), delta)))
    }
    setDate(next)
  }

  // Moving the start time moves the end with it, so the event keeps its duration.
  const changeStartTime = (next: string) => {
    const duration = fromInputs(endDate, endTime).getTime() - fromInputs(date, startTime).getTime()
    if (duration > 0) {
      const end = new Date(fromInputs(date, next).getTime() + duration)
      setEndDate(toDateInput(end))
      setEndTime(toTimeInput(end))
    }
    setStartTime(next)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    setFieldError(null)
    if (!title.trim()) return setFieldError("agendaTitleRequired")
    if (!date) return setFieldError("agendaDateRequired")
    if (locationError(location)) return
    const emails = event === null ? addEmails(guests, guestDraft) : []
    if (emails.some((m) => !isEmail(m))) return setFieldError("agendaGuestInvalid")
    const start = fromInputs(date, allDay ? "00:00" : startTime)
    const end = fromInputs(endDate, endTime)
    if (!allDay && end.getTime() <= start.getTime()) return setFieldError("agendaEndBeforeStart")
    const input: AgendaEventInput = {
      title: title.trim(),
      start: start.toISOString(),
      allDay,
      ...(allDay ? {} : { end: end.toISOString() }),
      ...((event === null || descriptionTouched) && description.trim() ? { description: description.trim() } : {}),
      ...(location ? { location } : {}),
      ...(emails.length ? { guestEmails: emails } : {}),
      ...(event === null && memberIds.length ? { memberIds } : {}),
    }
    setBusy(true)
    const error = await onSave(input, event?.id).catch((): AgendaTranslationKey => "agendaSaveError")
    setBusy(false)
    if (error) setErrorKey(error)
    else close()
  }

  const cancel = async () => {
    if (!event) return
    setBusy(true)
    const error = await onCancelEvent(event.id).catch((): AgendaTranslationKey => "agendaCancelError")
    setBusy(false)
    if (error) {
      setConfirming(false)
      setErrorKey(error)
    } else close()
  }

  const cancelDialog = event?.editable && (
    <AlertDialog open={confirming} onOpenChange={(next) => !busy && setConfirming(next)}>
      <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-sm rounded-lg border-neutral-border">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-body-16 font-semibold text-neutral-900">{t("agendaCancelEvent")}</AlertDialogTitle>
          <AlertDialogDescription className="text-body-14 text-neutral-600">{t("agendaCancelConfirm")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={busy} className={actionClass({ variant: "secondary", size: "md", className: "mt-0 sm:mt-0" })}>
            {t("agendaCancelConfirmNo")}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            aria-busy={busy || undefined}
            onClick={(e) => {
              // Stays open while the request runs: success closes everything, an error closes only this.
              e.preventDefault()
              void cancel()
            }}
            className={actionClass({ variant: "primary", size: "md", className: "border-error-dark bg-error-dark hover:border-error-darkest hover:bg-error-darkest" })}
          >
            {t("agendaCancelConfirmYes")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )

  const cancelButton = event?.editable && (
    <button type="button" disabled={busy} onClick={() => setConfirming(true)} className={actionClass({ variant: "ghost", size: "md", className: "text-error-dark hover:text-error-darkest" })}>
      {t("agendaCancelEvent")}
    </button>
  )

  const errorLine = (key: AgendaTranslationKey | null) =>
    key && (
      <p role="alert" className="text-body-13 text-error-dark">
        {t(key)}
      </p>
    )

  if (event && !editing) {
    const heading = event.busyOnly ? t("agendaBusy") : event.title || t("agendaUntitled")
    const day = event.allDay ? allDayDate(event) : eventStart(event)
    const people = event.memberIds
      .filter((id) => id !== event.ownerId)
      .map((id) => byId.get(id))
      .filter((m): m is CalendarMember => Boolean(m))
    // Guests not already listed with an avatar above (team invitees come back by name, outside guests by email).
    const shownNames = new Set(people.map((m) => m.name))
    const guestNames = event.guests.filter((g) => !(g.name && shownNames.has(g.name))).map((g) => g.name || g.email)
    return (
      <>
        <HeaderBar onClose={close}>
          <div className="flex items-start gap-3">
            <span className="mt-1.5 size-3.5 shrink-0 rounded" style={{ backgroundColor: event.busyOnly ? BUSY_COLOR : colleagueColor(event.ownerId) }} aria-hidden />
            <div className="min-w-0">
              <DialogTitle className="break-words text-body-18 font-semibold leading-snug text-neutral-900">{heading}</DialogTitle>
              <DialogDescription className="mt-1 text-body-14 text-neutral-500">{event.allDay ? `${when.format(day)} · ${t("agendaAllDay")}` : when.format(day)}</DialogDescription>
            </div>
          </div>
        </HeaderBar>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-6 pb-5 pt-3">
          {event.ownerName && <DetailRow icon={<Profile size={18} aria-hidden />}>{t("agendaOrganizer", { name: event.ownerName })}</DetailRow>}
          {event.location?.kind === "in_person" && <DetailRow icon={<Location size={18} aria-hidden />}>{event.location.address}</DetailRow>}
          {event.location?.kind === "jsynq_video" && <DetailRow icon={<Video size={18} aria-hidden />}>{t("agendaLocationVideo")}</DetailRow>}
          {event.location?.kind === "link" && (
            <DetailRow icon={<Link2 size={18} aria-hidden />}>
              <a href={event.location.url} target="_blank" rel="noopener noreferrer" className="break-all text-primary-dark underline">
                {event.location.url}
              </a>
            </DetailRow>
          )}
          {people.length > 0 && (
            <DetailRow icon={<Profile2User size={18} aria-hidden />}>
              <ul aria-label={t("agendaFieldMembers")} className="flex flex-col gap-1.5">
                {people.map((m) => (
                  <li key={m.id} className="flex min-w-0 items-center gap-2">
                    <PersonAvatar person={m} />
                    <span className="truncate">{m.name || m.email}</span>
                  </li>
                ))}
              </ul>
            </DetailRow>
          )}
          {guestNames.length > 0 && (
            <DetailRow icon={<Sms size={18} aria-hidden />}>
              <dl>
                <dt className="font-medium">{t("agendaGuestsLabel")}</dt>
                <dd className="break-words">{guestNames.join(", ")}</dd>
              </dl>
            </DetailRow>
          )}
          {!event.editable && (
            <DetailRow icon={<Calendar1 size={18} aria-hidden />}>
              <span className="text-body-13 text-neutral-500">{t("agendaReadOnly")}</span>
            </DetailRow>
          )}
          {errorLine(errorKey)}
        </div>
        {event.editable && (
          <div className="flex flex-col-reverse gap-2 border-t border-neutral-border px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:pb-3">
            {cancelButton}
            <button type="button" onClick={() => setEditing(true)} className={actionClass({ variant: "primary", size: "md", className: "sm:min-w-28" })}>
              {t("agendaEdit")}
            </button>
          </div>
        )}
        {cancelDialog}
      </>
    )
  }

  return (
    <>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <HeaderBar onClose={close}>
          <DialogTitle className="text-body-14 font-semibold text-neutral-500">{event ? t("agendaDialogEditTitle") : t("agendaDialogNewTitle")}</DialogTitle>
          <DialogDescription className="sr-only">{t("agendaDialogDescription")}</DialogDescription>
        </HeaderBar>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-6 pb-4 pt-2">
          <input
            id="agenda-title"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            aria-label={t("agendaFieldTitle")}
            placeholder={t("agendaTitlePlaceholder")}
            aria-invalid={fieldError === "agendaTitleRequired" || undefined}
            className={cn(FIELD_INPUT_CLASS, "h-10 shrink-0 text-body-18 font-medium aria-[invalid]:border-error-dark")}
          />
          <WhenFields
            date={date}
            endDate={endDate}
            startTime={startTime}
            endTime={endTime}
            allDay={allDay}
            onDateChange={changeDate}
            onEndDateChange={setEndDate}
            onStartTimeChange={changeStartTime}
            onEndTimeChange={setEndTime}
            onAllDayChange={setAllDay}
          />
          {event === null
            ? members.length > 0 && <PeopleField members={members} selected={memberIds} onChange={setMemberIds} />
            : eventPeople.some((id) => byId.has(id)) && <PeopleField readOnly members={members} selected={eventPeople} onChange={() => {}} />}
          {event === null && <GuestEmailsField emails={guests} onEmailsChange={setGuests} draft={guestDraft} onDraftChange={setGuestDraft} />}
          <LocationField value={location} onChange={setLocation} t={t} allowVideo={allowVideo} showError={submitted} />
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="agenda-description">{t("agendaFieldDescription")}</FieldLabel>
            <textarea
              id="agenda-description"
              rows={3}
              maxLength={5000}
              value={description}
              aria-describedby={event ? "agenda-description-hint" : undefined}
              onChange={(e) => {
                setDescription(e.target.value)
                setDescriptionTouched(true)
              }}
              className={cn(FIELD_INPUT_CLASS, "min-h-[84px] resize-y py-2")}
            />
            {event && (
              <p id="agenda-description-hint" className="text-body-12 text-neutral-500">
                {t("agendaDescriptionKeepHint")}
              </p>
            )}
          </div>
          {errorLine(fieldError ?? errorKey)}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-neutral-border px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:pb-3">
          <div className="flex sm:flex-1">{cancelButton}</div>
          {event && (
            <button type="button" disabled={busy} onClick={() => setEditing(false)} className={actionClass({ variant: "secondary", size: "md" })}>
              {t("agendaBack")}
            </button>
          )}
          <button type="submit" disabled={busy} aria-busy={busy || undefined} className={actionClass({ variant: "primary", size: "md", className: "sm:min-w-28" })}>
            {busy ? t("agendaSaving") : t("agendaSave")}
          </button>
        </div>
      </form>
      {cancelDialog}
    </>
  )
}
