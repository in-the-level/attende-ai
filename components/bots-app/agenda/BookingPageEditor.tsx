"use client"

import { X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { getProjectsAction } from "actions/projects/getProjects"
import type { IProject } from "app/_types/Project"
import { useBotLookups } from "components/automations/bot/useBotLookups"
import { useAutomationsT } from "components/automations/ui/useAutomationsT"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "components/ui/dialog"
import type { AgendaBookingPage, BookingPageInput, CalendarMember } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { projectHasCrmBoard } from "lib/utils/projectType"
import { actionClass } from "../ui/actionStyles"
import { BookingPageStep1 } from "./booking/BookingPageStep1"
import { BookingPageStep2 } from "./booking/BookingPageStep2"
import { type BookingDraft, type DraftError, draftFromPage, inputFromDraft, stepOneError, stepTwoError } from "./booking/draft"
import { useAgendaT } from "./useAgendaT"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** `null` creates a page. */
  page: AgendaBookingPage | null
  members: CalendarMember[]
  /** Resolves to a translation key of the error, or `null` on success. */
  onSave: (input: BookingPageInput, id?: string) => Promise<AgendaTranslationKey | null>
}

/**
 * Booking page editor: a two-step modal (step 1 name, duration, hours, time zone, window, limits;
 * step 2 location, hosts, CRM stage, active). Full screen on phones.
 */
export function BookingPageEditor(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        hideCloseButton
        className="flex h-[100dvh] max-h-none w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-neutral-border bg-white p-0 pt-[env(safe-area-inset-top)] shadow-[0px_8px_30px_-8px_rgba(29,29,38,0.2)] sm:h-auto sm:max-h-[744px] sm:max-w-[500px] sm:rounded-lg sm:pt-0"
      >
        <Body key={props.page?.id ?? "new"} {...props} />
      </DialogContent>
    </Dialog>
  )
}

function Body({ onOpenChange, page, members, onSave }: Props) {
  const { t } = useAgendaT()
  const { t: tAuto } = useAutomationsT()
  const lookups = useBotLookups("")
  const [projects, setProjects] = useState<IProject[]>([])
  const [step, setStep] = useState<1 | 2>(1)
  const [draft, setDraft] = useState<BookingDraft>(() => draftFromPage(page))
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState<{ 1: boolean; 2: boolean }>({ 1: false, 2: false })
  const [errorKey, setErrorKey] = useState<AgendaTranslationKey | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    void getProjectsAction({ limit: 100, archieved: false }).then((res) => {
      if (live && res.success) setProjects(res.data.filter((p) => projectHasCrmBoard(p)))
    })
    return () => {
      live = false
    }
  }, [])

  const patch = (next: Partial<BookingDraft>) => setDraft((d) => ({ ...d, ...next }))
  const keyOf = (err: DraftError | null) => (err && err !== "inline" ? err : null)
  const goTo = (next: 1 | 2) => {
    setStep(next)
    scroller.current?.scrollTo?.({ top: 0 })
  }

  const next = () => {
    setTried((s) => ({ ...s, 1: true }))
    const err = stepOneError(draft)
    setErrorKey(keyOf(err))
    if (!err) goTo(2)
  }

  const submit = async () => {
    setTried({ 1: true, 2: true })
    setErrorKey(null)
    const first = stepOneError(draft)
    if (first) {
      setErrorKey(keyOf(first))
      return goTo(1)
    }
    const second = stepTwoError(draft)
    if (second) return setErrorKey(keyOf(second))
    setBusy(true)
    const err = await onSave(inputFromDraft(draft, page), page?.id).catch((): AgendaTranslationKey => "agendaPageSaveError")
    setBusy(false)
    if (err) setErrorKey(err)
    else onOpenChange(false)
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (step === 1) next()
        else void submit()
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-neutral-50 px-6 py-4">
        <div className="min-w-0">
          <DialogTitle className="truncate text-body-16 font-bold text-neutral-700">{page ? t("agendaPageEditorEditTitle") : t("agendaPageEditorNewTitle")}</DialogTitle>
          <DialogDescription className="text-body-12 text-neutral-500">{t("agendaPageStepOf", { step })}</DialogDescription>
        </div>
        <button type="button" onClick={() => onOpenChange(false)} aria-label={t("agendaClose")} className="flex size-8 shrink-0 items-center justify-center rounded hover:bg-neutral-10">
          <X size={16} className="text-neutral-500" aria-hidden />
        </button>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4">
        {step === 1 ? (
          <BookingPageStep1 draft={draft} onChange={patch} showErrors={tried[1]} />
        ) : (
          <BookingPageStep2 draft={draft} onChange={patch} members={members} projects={projects} lookups={lookups} tAuto={tAuto} showErrors={tried[2]} />
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-neutral-50 px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
        {errorKey && (
          <p role="alert" className="text-body-13 text-error-dark">
            {t(errorKey)}
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          {step === 1 ? (
            <button key="close" type="button" onClick={() => onOpenChange(false)} className={actionClass({ variant: "secondary", size: "md" })}>
              {t("agendaClose")}
            </button>
          ) : (
            <button
              key="back"
              type="button"
              disabled={busy}
              onClick={() => {
                setErrorKey(null)
                goTo(1)
              }}
              className={actionClass({ variant: "secondary", size: "md" })}
            >
              {t("agendaBack")}
            </button>
          )}
          {step === 1 ? (
            <button key="next" type="submit" className={actionClass({ variant: "primary", size: "md", className: "min-w-28" })}>
              {t("agendaNext")}
            </button>
          ) : (
            <button key="save" type="submit" disabled={busy} aria-busy={busy || undefined} className={actionClass({ variant: "primary", size: "md", className: "min-w-28" })}>
              {busy ? t("agendaSaving") : t("agendaSave")}
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
