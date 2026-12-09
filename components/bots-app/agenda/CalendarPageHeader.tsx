"use client"

import { Add } from "iconsax-react"
import { memo } from "react"
import { actionClass } from "../ui/actionStyles"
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
        <h1 className="text-title font-semibold text-foreground">{t("agendaTitle")}</h1>
        <p className="text-label text-muted-foreground max-md:hidden">{t("agendaSubtitle")}</p>
      </div>
      <button
        type="button"
        onClick={onNewEvent}
        className={actionClass({ variant: "primary", size: "md" })}
      >
        <Add size={16} aria-hidden />
        {t("agendaNewEvent")}
      </button>
    </header>
  )
}

export const CalendarPageHeader = memo(CalendarPageHeaderImpl)
