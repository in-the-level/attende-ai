"use client"

import { Add, Edit2, Trash } from "iconsax-react"
import { Loader2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { deleteBookingPageAction, updateBookingPageAction } from "actions/attende/calendar"
import { showToast } from "app/utils/showToast"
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
import { Switch } from "components/ui/switch"
import { cn } from "@/lib/utils"
import type { AgendaBookingPage } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { actionClass } from "../ui/actionStyles"
import { useAgendaT } from "./useAgendaT"

type Props = {
  pages: AgendaBookingPage[]
  /** Opens the editor for that page (`null` = a new page). */
  onEdit: (page: AgendaBookingPage | null) => void
  /** The server's copy of a page after a toggle. */
  onUpdated: (page: AgendaBookingPage) => void
  /** A page was deleted: reload the list. */
  onChanged: () => void
}

const LOCATION_KEY: Record<AgendaBookingPage["location"]["kind"], AgendaTranslationKey> = {
  jsynq_video: "agendaLocationVideo",
  in_person: "agendaLocationInPerson",
  link: "agendaLocationLink",
}

/**
 * Booking page cards (title, duration and location, active switch, public link with copy, edit,
 * delete with confirm) and "New booking page". Sized for the left panel.
 */
export function BookingPagesList({ pages, onEdit, onUpdated, onChanged }: Props) {
  const { t } = useAgendaT()
  const [deleteTarget, setDeleteTarget] = useState<AgendaBookingPage | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
    },
    []
  )
  /** Optimistic switch state until the server answers. */
  const [activeOverride, setActiveOverride] = useState<Record<string, boolean>>({})
  /** Pages whose switch PATCH is in flight: their switch is disabled. */
  const [pending, setPending] = useState<Record<string, true>>({})
  const dropOverride = (id: string) =>
    setActiveOverride((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })

  const copyLink = async (page: AgendaBookingPage) => {
    try {
      await navigator.clipboard.writeText(page.publicUrl)
      setCopiedId(page.id)
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
      copiedTimer.current = setTimeout(() => setCopiedId(null), 2000)
      showToast("success", t("agendaPageCopied"))
    } catch {
      showToast("error", t("agendaPageCopyError"))
    }
  }

  const toggleActive = async (page: AgendaBookingPage, isActive: boolean) => {
    if (pending[page.id]) return
    setPending((prev) => ({ ...prev, [page.id]: true }))
    setActiveOverride((prev) => ({ ...prev, [page.id]: isActive }))
    const res = await updateBookingPageAction(page.id, { isActive }).catch(() => null)
    dropOverride(page.id)
    setPending((prev) => {
      const next = { ...prev }
      delete next[page.id]
      return next
    })
    if (!res?.success) return showToast("error", t("agendaPageUpdateError"))
    onUpdated(res.data)
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      const res = await deleteBookingPageAction(deleteTarget.id).catch(() => null)
      // Already gone counts as deleted.
      if (!res || (!res.success && res.reference !== "PAGE_NOT_FOUND")) return showToast("error", t("agendaPageDeleteError"))
      setDeleteTarget(null)
      onChanged()
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {pages.map((page) => {
        const isActive = activeOverride[page.id] ?? page.isActive
        const copied = copiedId === page.id
        const meta = [t("agendaPageMinutes", { count: page.durationMinutes }), t(LOCATION_KEY[page.location.kind])].join(" · ")
        return (
          <article key={page.id} className={cn("flex flex-col gap-2.5 rounded-lg border border-neutral-border bg-white p-3 transition-opacity", !isActive && "opacity-70")}>
            <div className="flex items-start gap-2">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex min-w-0 items-center gap-1.5">
                  <h3 className="truncate text-body-13 font-semibold text-neutral-800">{page.title}</h3>
                  {!isActive && <span className="shrink-0 rounded-full bg-neutral-10 px-1.5 py-px text-body-10 font-semibold text-neutral-500">{t("agendaPagePaused")}</span>}
                </span>
                <span className="truncate text-body-11 text-neutral-400">{meta}</span>
              </span>
              <Switch size="sm" checked={isActive} disabled={Boolean(pending[page.id])} aria-busy={pending[page.id] || undefined} onCheckedChange={(checked) => void toggleActive(page, checked)} aria-label={t("agendaPageActiveLabel", { title: page.title })} />
            </div>
            <div className="flex h-8 items-center gap-1.5 rounded bg-neutral-10 pl-2.5 pr-1">
              <span className="min-w-0 flex-1 truncate text-body-11 text-neutral-500">{page.publicUrl.replace(/^https?:\/\//, "")}</span>
              <button
                type="button"
                onClick={() => void copyLink(page)}
                aria-label={`${t("agendaPageCopyLink")}: ${page.title}`}
                className={cn("h-6 rounded-[3px] bg-white px-2 text-body-11 font-semibold", copied ? "text-primary-dark" : "text-neutral-700")}
              >
                {copied ? t("agendaPageCopiedShort") : t("agendaPageCopy")}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onEdit(page)}
                aria-label={`${t("agendaEdit")}: ${page.title}`}
                className="-ml-2 flex h-8 items-center gap-1.5 rounded px-2 text-body-12 font-semibold text-primary-dark hover:bg-primary-clean"
              >
                <Edit2 size={13} aria-hidden />
                {t("agendaEdit")}
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(page)}
                aria-label={`${t("agendaPageDelete")}: ${page.title}`}
                className="-mr-1 flex size-8 items-center justify-center rounded text-neutral-400 hover:bg-error-clean hover:text-error-dark"
              >
                <Trash size={14} aria-hidden />
              </button>
            </div>
          </article>
        )
      })}

      <button
        type="button"
        onClick={() => onEdit(null)}
        className="flex h-[38px] items-center justify-center gap-1.5 rounded-md border border-dashed border-neutral-100 text-body-12 font-semibold text-primary-dark transition-colors hover:bg-white"
      >
        <Add size={14} aria-hidden />
        {t("agendaPageNew")}
      </button>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && !isDeleting && setDeleteTarget(null)}>
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-sm rounded-lg border-neutral-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-body-16 font-semibold text-neutral-900">{t("agendaPageDeleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription className="text-body-14 text-neutral-600">{t("agendaPageDeleteConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:space-x-0">
            <AlertDialogCancel disabled={isDeleting} className={actionClass({ variant: "secondary", size: "md", className: "mt-0 sm:mt-0" })}>
              {t("agendaPageDeleteNo")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              aria-busy={isDeleting || undefined}
              onClick={(e) => {
                // Stays open while the request runs.
                e.preventDefault()
                void confirmDelete()
              }}
              className={actionClass({ variant: "primary", size: "md", className: "border-error-dark bg-error-dark hover:border-error-darkest hover:bg-error-darkest" })}
            >
              {isDeleting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : t("agendaPageDeleteYes")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
