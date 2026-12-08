"use client"

import { Add } from "iconsax-react"
import { memo } from "react"
import { useAgendaT } from "./useAgendaT"

export type CalendarPageHeaderProps = {
  onNewEvent: () => void
}

/** Title, subtitle and "New event". */
function CalendarPageHeaderImpl({ onNewEvent }: CalendarPageHeaderProps) {
  const { t } = useAgendaT()
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="text-heading-24 font-semibold leading-tight text-neutral-800 max-md:text-[18px]">{t("agendaTitle")}</h1>
        <p className="text-body-13 text-neutral-400 max-md:hidden">{t("agendaSubtitle")}</p>
      </div>
      <button
        type="button"
        onClick={onNewEvent}
        className="flex h-9 items-center gap-1.5 rounded border border-primary-dark bg-primary-dark px-3.5 text-body-14 font-semibold text-white transition-colors hover:border-primary-darkest hover:bg-primary-darkest"
      >
        <Add size={16} aria-hidden />
        {t("agendaNewEvent")}
      </button>
    </header>
  )
}

export const CalendarPageHeader = memo(CalendarPageHeaderImpl)
