"use client"

import { useEffect, useState } from "react"
import { addDays, allDayDate, eventEnd, eventStart, fromInputs, locationError, toDateInput, toTimeInput } from "lib/attende/calendar/model"
import type { AgendaEvent, AgendaEventInput, CalendarLocation, CalendarMember } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { actionClass } from "../ui/actionStyles"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "components/ui/dialog"
import { LocationField } from "./LocationField"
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

const INPUT = "h-10 w-full rounded-lg border border-neutral-100 bg-white px-3 text-body-14 text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function EventDialog(props: Props) {
  const { open, onOpenChange, event } = props
  // Radix unmounts the content on close, so the body resets its own state every time the dialog opens.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto rounded-3xl border-neutral-border bg-white p-5 sm:p-7">
        <Body key={event?.id ?? "new"} {...props} />
      </DialogContent>
    </Dialog>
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
  const end0 = event ? eventEnd(event) : initialEnd && initialEnd.getTime() > start0.getTime() ? initialEnd : new Date(start0.getTime() + 60 * 60_000)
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
  const [guests, setGuests] = useState("")
  const [memberIds, setMemberIds] = useState<string[]>(() => (event ? [] : (initialMemberIds ?? [])))
  const [fieldError, setFieldError] = useState<AgendaTranslationKey | null>(null)

  useEffect(() => setErrorKey(null), [editing])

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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    setFieldError(null)
    if (!title.trim()) return setFieldError("agendaTitleRequired")
    if (!date) return setFieldError("agendaDateRequired")
    if (locationError(location)) return
    const emails = guests.split(",").map((s) => s.trim()).filter(Boolean)
    if (emails.some((m) => !EMAIL_RE.test(m))) return setFieldError("agendaGuestInvalid")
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
      ...(memberIds.length ? { memberIds } : {}),
    }
    setBusy(true)
    const error = await onSave(input, event?.id)
    setBusy(false)
    if (error) setErrorKey(error)
    else onOpenChange(false)
  }

  const cancel = async () => {
    if (!event) return
    setBusy(true)
    const error = await onCancelEvent(event.id)
    setBusy(false)
    if (error) {
      setConfirming(false)
      setErrorKey(error)
    } else onOpenChange(false)
  }

  if (event && !editing) {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="text-body-18 text-neutral-900">{event.title}</DialogTitle>
          <DialogDescription className="text-body-14 text-neutral-500">
            {event.allDay ? `${when.format(event.allDay ? allDayDate(event) : eventStart(event))} · ${t("agendaAllDay")}` : when.format(event.allDay ? allDayDate(event) : eventStart(event))}
          </DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col gap-2 text-body-14 text-neutral-700">
          {event.ownerName && <p>{t("agendaOrganizer", { name: event.ownerName })}</p>}
          {event.location?.kind === "in_person" && <p>{event.location.address}</p>}
          {event.location?.kind === "jsynq_video" && <p>{t("agendaLocationVideo")}</p>}
          {event.location?.kind === "link" && (
            <a href={event.location.url} target="_blank" rel="noopener noreferrer" className="break-all text-primary-dark underline">
              {event.location.url}
            </a>
          )}
          {event.guests.length > 0 && (
            <div>
              <dt className="font-medium">{t("agendaGuestsLabel")}</dt>
              <dd>{event.guests.map((g) => g.name || g.email).join(", ")}</dd>
            </div>
          )}
        </dl>
        {errorKey && (
          <p role="alert" className="text-body-13 text-error-dark">
            {t(errorKey)}
          </p>
        )}
        {!event.editable && <p className="text-body-13 text-neutral-500">{t("agendaReadOnly")}</p>}
        {confirming ? (
          <div className="flex flex-col gap-3">
            <p className="text-body-14 text-neutral-700">{t("agendaCancelConfirm")}</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" disabled={busy} onClick={() => setConfirming(false)} className={actionClass({ variant: "secondary", size: "lg" })}>
                {t("agendaCancelConfirmNo")}
              </button>
              <button type="button" disabled={busy} onClick={cancel} className={actionClass({ variant: "primary", size: "lg", className: "border-error-dark bg-error-dark hover:border-error-darkest hover:bg-error-darkest" })}>
                {t("agendaCancelConfirmYes")}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => onOpenChange(false)} className={actionClass({ variant: "secondary", size: "lg" })}>
              {t("agendaClose")}
            </button>
            {event.editable && (
              <>
                <button type="button" onClick={() => setConfirming(true)} className={actionClass({ variant: "secondary", size: "lg" })}>
                  {t("agendaCancelEvent")}
                </button>
                <button type="button" onClick={() => setEditing(true)} className={actionClass({ variant: "primary", size: "lg" })}>
                  {t("agendaEdit")}
                </button>
              </>
            )}
          </div>
        )}
      </>
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle className="text-body-18 text-neutral-900">{event ? t("agendaDialogEditTitle") : t("agendaDialogNewTitle")}</DialogTitle>
        <DialogDescription className="sr-only">{t("agendaDialogDescription")}</DialogDescription>
      </DialogHeader>
      <div>
        <label htmlFor="agenda-title" className="mb-1 block text-body-13 font-medium text-neutral-700">
          {t("agendaFieldTitle")}
        </label>
        <input id="agenda-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} className={INPUT} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="agenda-date" className="mb-1 block text-body-13 font-medium text-neutral-700">
            {t("agendaFieldDate")}
          </label>
          <input id="agenda-date" type="date" value={date} onChange={(e) => changeDate(e.target.value)} className={INPUT} />
        </div>
        {!allDay && (
          <>
            <div>
              <label htmlFor="agenda-start" className="mb-1 block text-body-13 font-medium text-neutral-700">
                {t("agendaFieldStart")}
              </label>
              <input id="agenda-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={INPUT} />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="agenda-end-date" className="mb-1 block text-body-13 font-medium text-neutral-700">
                {t("agendaFieldEndDate")}
              </label>
              <input id="agenda-end-date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={INPUT} />
            </div>
            <div>
              <label htmlFor="agenda-end" className="mb-1 block text-body-13 font-medium text-neutral-700">
                {t("agendaFieldEnd")}
              </label>
              <input id="agenda-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={INPUT} />
            </div>
          </>
        )}
      </div>
      <label className="flex items-center gap-2 text-body-14 text-neutral-700">
        <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
        {t("agendaFieldAllDay")}
      </label>
      <LocationField value={location} onChange={setLocation} t={t} allowVideo={allowVideo} showError={submitted} />
      <div>
        <label htmlFor="agenda-description" className="mb-1 block text-body-13 font-medium text-neutral-700">
          {t("agendaFieldDescription")}
        </label>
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
          className={`${INPUT} h-auto py-2`}
        />
        {event && (
          <p id="agenda-description-hint" className="mt-1 text-body-12 text-neutral-500">
            {t("agendaDescriptionKeepHint")}
          </p>
        )}
      </div>
      {event === null && (
      <div>
        <label htmlFor="agenda-guests" className="mb-1 block text-body-13 font-medium text-neutral-700">
          {t("agendaFieldGuests")}
        </label>
        <input id="agenda-guests" value={guests} onChange={(e) => setGuests(e.target.value)} className={INPUT} />
      </div>
      )}
      {event === null && members.length > 0 && (
        <fieldset>
          <legend className="mb-1 text-body-13 font-medium text-neutral-700">{t("agendaFieldMembers")}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {members.map((m) => (
              <label key={m.id} className="flex items-center gap-2 text-body-14 text-neutral-700">
                <input type="checkbox" checked={memberIds.includes(m.id)} onChange={(e) => setMemberIds((ids) => (e.target.checked ? [...ids, m.id] : ids.filter((i) => i !== m.id)))} />
                {m.name || m.email}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {(fieldError || errorKey) && (
        <p role="alert" className="text-body-13 text-error-dark">
          {t((fieldError ?? errorKey)!)}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" disabled={busy} onClick={() => (event ? setEditing(false) : onOpenChange(false))} className={actionClass({ variant: "secondary", size: "lg" })}>
          {t("agendaClose")}
        </button>
        <button type="submit" disabled={busy} aria-busy={busy || undefined} className={actionClass({ variant: "primary", size: "lg" })}>
          {busy ? t("agendaSaving") : t("agendaSave")}
        </button>
      </div>
    </form>
  )
}
