"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { createBookingPageAction, deleteBookingPageAction, loadBookingPagesAction, updateBookingPageAction } from "actions/attende/calendar"
import { showToast } from "app/utils/showToast"
import type { AgendaBookingPage, BookingPageInput, CalendarMember } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { actionClass } from "../ui/actionStyles"
import { BookingPageEditor } from "./BookingPageEditor"
import { useAgendaT } from "./useAgendaT"

const saveErrorKey = (res: { reference?: string }): AgendaTranslationKey =>
  res.reference === "PAGE_NOT_FOUND" ? "agendaPageNotFound" : res.reference === "LOCATION_INVALID" ? "agendaLocationInvalid" : "agendaPageSaveError"

export function BookingPagesList({ members }: { members: CalendarMember[] }) {
  const { t } = useAgendaT()
  const [pages, setPages] = useState<AgendaBookingPage[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [editor, setEditor] = useState<{ page: AgendaBookingPage | null } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const alive = useRef(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await loadBookingPagesAction()
    if (!alive.current) return
    setLoading(false)
    setFailed(!res.success)
    if (res.success) setPages(res.data)
  }, [])
  useEffect(() => {
    alive.current = true
    void load()
    return () => {
      alive.current = false
    }
  }, [load])

  const save = async (input: BookingPageInput, id?: string): Promise<AgendaTranslationKey | null> => {
    const res = id ? await updateBookingPageAction(id, input) : await createBookingPageAction(input)
    if (!res.success) return saveErrorKey(res)
    await load()
    return null
  }

  const toggle = async (p: AgendaBookingPage) => {
    const res = await updateBookingPageAction(p.id, { isActive: !p.isActive })
    if (!res.success) return showToast("error", t("agendaPageUpdateError"))
    setPages((list) => list.map((x) => (x.id === p.id ? res.data : x)))
  }
  const copy = async (p: AgendaBookingPage) => {
    try {
      await navigator.clipboard.writeText(p.publicUrl)
      showToast("success", t("agendaPageCopied"))
    } catch {
      showToast("error", t("agendaPageCopyError"))
    }
  }
  const remove = async (id: string) => {
    const res = await deleteBookingPageAction(id)
    if (!res.success && res.reference !== "PAGE_NOT_FOUND") return showToast("error", t("agendaPageDeleteError"))
    setDeleting(null)
    await load()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-body-14 text-neutral-500">{t("agendaPagesSubtitle")}</p>
        <button type="button" onClick={() => setEditor({ page: null })} className={actionClass({ variant: "primary", size: "md" })}>
          {t("agendaPageNew")}
        </button>
      </div>
      {failed && (
        <div role="alert" className="flex items-center gap-3 text-body-14 text-error-dark">
          {t("agendaPagesLoadError")}
          <button type="button" onClick={() => void load()} className={actionClass({ variant: "secondary", size: "sm" })}>
            {t("agendaRetry")}
          </button>
        </div>
      )}
      {!loading && !failed && pages.length === 0 && <p className="text-body-14 text-neutral-500">{t("agendaPagesEmpty")}</p>}
      <ul aria-busy={loading || undefined} className="flex flex-col gap-3">
        {pages.map((p) => (
          <li key={p.id} className="flex flex-col gap-3 rounded-2xl border border-neutral-100 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-body-16 font-semibold text-neutral-900">{p.title}</h3>
                <p className="text-body-13 text-neutral-500">{t("agendaPageMinutes", { count: p.durationMinutes })}</p>
              </div>
              <label className="flex items-center gap-2 text-body-14 text-neutral-800">
                <input type="checkbox" role="switch" aria-label={t("agendaPageActiveLabel", { title: p.title })} checked={p.isActive} onChange={() => void toggle(p)} />
                {t("agendaPageActive")}
              </label>
              <button type="button" onClick={() => void copy(p)} className={actionClass({ variant: "secondary", size: "sm" })}>
                {t("agendaPageCopyLink")}
              </button>
              <button type="button" onClick={() => setEditor({ page: p })} className={actionClass({ variant: "secondary", size: "sm" })}>
                {t("agendaEdit")}
              </button>
              <button type="button" onClick={() => setDeleting(p.id)} className={actionClass({ variant: "ghost", size: "sm" })}>
                {t("agendaPageDelete")}
              </button>
            </div>
            {deleting === p.id && (
              <div role="alertdialog" aria-label={t("agendaPageDeleteConfirm")} className="flex flex-wrap items-center gap-2 text-body-14 text-neutral-800">
                {t("agendaPageDeleteConfirm")}
                <button type="button" onClick={() => void remove(p.id)} className={actionClass({ variant: "primary", size: "sm" })}>
                  {t("agendaPageDeleteYes")}
                </button>
                <button type="button" onClick={() => setDeleting(null)} className={actionClass({ variant: "secondary", size: "sm" })}>
                  {t("agendaPageDeleteNo")}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editor && <BookingPageEditor open onOpenChange={(open) => !open && setEditor(null)} page={editor.page} members={members} onSave={save} />}
    </div>
  )
}
