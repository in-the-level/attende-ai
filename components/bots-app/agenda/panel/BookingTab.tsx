"use client"

import { Add } from "iconsax-react"
import { Loader2 } from "lucide-react"
import { memo, useEffect } from "react"
import type { AgendaBookingPage } from "lib/attende/calendar/types"
import { BookingPagesList } from "../BookingPagesList"
import type { BookingPagesStatus } from "../useBookingPages"
import { useAgendaT } from "../useAgendaT"

export type BookingTabProps = {
  pages: AgendaBookingPage[]
  status: BookingPagesStatus
  /** Fetches the first time only — the list is kept by the page (`useBookingPages`). */
  ensureLoaded: () => void
  reload: () => void
  /** `null` = a new page. */
  onEdit: (page: AgendaBookingPage | null) => void
  onUpdated: (page: AgendaBookingPage) => void
}

/** "Booking" tab: booking page cards; loads the list the first time it is shown. */
function BookingTabImpl({ pages, status, ensureLoaded, reload, onEdit, onUpdated }: BookingTabProps) {
  const { t } = useAgendaT()
  useEffect(() => ensureLoaded(), [ensureLoaded])

  if (status === "idle" || status === "loading") {
    return (
      <div className="flex justify-center py-6 text-neutral-400" aria-busy>
        <Loader2 className="size-4 animate-spin" aria-hidden />
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => onEdit(null)}
        className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-neutral-50 bg-white text-body-13 font-semibold text-neutral-700 transition-colors hover:bg-neutral-10"
      >
        <Add size={16} aria-hidden />
        {t("agendaPageNew")}
      </button>
      {status === "error" && (
        <p role="alert" className="flex items-center justify-between gap-2 px-1 text-body-12 text-error-dark">
          {t("agendaPagesLoadError")}
          <button type="button" onClick={reload} className="shrink-0 font-semibold text-primary-dark hover:underline">
            {t("agendaRetry")}
          </button>
        </p>
      )}
      {status === "ready" && pages.length === 0 && <p className="px-1 text-body-12 text-neutral-400">{t("agendaPagesEmpty")}</p>}
      <BookingPagesList pages={pages} onEdit={onEdit} onUpdated={onUpdated} onChanged={reload} />
    </>
  )
}

export const BookingTab = memo(BookingTabImpl)
