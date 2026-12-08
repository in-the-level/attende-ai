"use client"

import { Copy, Edit2, Trash } from "iconsax-react"
import { useState } from "react"
import { deleteBookingPageAction, updateBookingPageAction } from "actions/attende/calendar"
import { showToast } from "app/utils/showToast"
import { cn } from "@/lib/utils"
import type { AgendaBookingPage } from "lib/attende/calendar/types"
import { useAgendaT } from "./useAgendaT"

type Props = {
  pages: AgendaBookingPage[]
  /** Opens the editor for that page. */
  onEdit: (page: AgendaBookingPage) => void
  /** The server's copy of a page after a toggle. */
  onUpdated: (page: AgendaBookingPage) => void
  /** A page was deleted: reload the list. */
  onChanged: () => void
}

const smallButton =
  "flex h-7 items-center gap-1 rounded border border-neutral-50 bg-white px-2 text-body-12 font-semibold text-neutral-700 transition-colors hover:bg-neutral-10"

/** Booking page cards (title, duration, active switch, copy link, edit, delete with confirm), sized for the left panel. */
export function BookingPagesList({ pages, onEdit, onUpdated, onChanged }: Props) {
  const { t } = useAgendaT()
  const [deleting, setDeleting] = useState<string | null>(null)

  const toggle = async (p: AgendaBookingPage) => {
    const res = await updateBookingPageAction(p.id, { isActive: !p.isActive })
    if (!res.success) return showToast("error", t("agendaPageUpdateError"))
    onUpdated(res.data)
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
    onChanged()
  }

  return (
    <ul className="flex flex-col gap-2">
      {pages.map((p) => (
        <li key={p.id} className="flex flex-col gap-2 rounded-lg border border-neutral-50 bg-white p-2.5">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h3 className={cn("truncate text-body-13 font-semibold", p.isActive ? "text-neutral-900" : "text-neutral-400")}>{p.title}</h3>
              <p className="text-body-12 text-neutral-400">{t("agendaPageMinutes", { count: p.durationMinutes })}</p>
            </div>
            <label className="flex shrink-0 items-center gap-1.5 text-body-12 text-neutral-500">
              <input
                type="checkbox"
                role="switch"
                aria-label={t("agendaPageActiveLabel", { title: p.title })}
                checked={p.isActive}
                onChange={() => void toggle(p)}
              />
              {t("agendaPageActive")}
            </label>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => void copy(p)} className={smallButton}>
              <Copy size={14} aria-hidden />
              {t("agendaPageCopyLink")}
            </button>
            <button type="button" onClick={() => onEdit(p)} aria-label={`${t("agendaEdit")}: ${p.title}`} className={smallButton}>
              <Edit2 size={14} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setDeleting(p.id)}
              aria-label={`${t("agendaPageDelete")}: ${p.title}`}
              className={cn(smallButton, "ml-auto")}
            >
              <Trash size={14} aria-hidden />
            </button>
          </div>
          {deleting === p.id && (
            <div role="alertdialog" aria-label={t("agendaPageDeleteConfirm")} className="flex flex-col gap-2 text-body-12 text-neutral-800">
              {t("agendaPageDeleteConfirm")}
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => void remove(p.id)}
                  className={cn(smallButton, "border-error-dark bg-error-dark text-white hover:bg-error-darkest")}
                >
                  {t("agendaPageDeleteYes")}
                </button>
                <button type="button" onClick={() => setDeleting(null)} className={smallButton}>
                  {t("agendaPageDeleteNo")}
                </button>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
