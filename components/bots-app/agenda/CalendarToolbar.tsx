"use client"

import { format } from "date-fns"
import { ArrowLeft2, ArrowRight2, Global, Refresh2, SidebarRight } from "iconsax-react"
import { memo, useMemo } from "react"
import { cn } from "@/lib/utils"
import { addDays, startOfWeek } from "lib/attende/calendar/model"
import { timeZoneCity, timeZoneOffset } from "lib/attende/calendar/timeZoneLabels"
import type { AgendaView } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { DATE_FNS_LOCALE } from "./panel/MonthTab"
import { useAgendaT } from "./useAgendaT"

export type CalendarToolbarProps = {
  view: AgendaView
  date: Date
  onToday: () => void
  onPrev: () => void
  onNext: () => void
  onViewChange: (view: AgendaView) => void
  /** Phones are always on the day view: no switch. */
  showViewSwitch: boolean
  onRefresh: () => void
  isRefreshing: boolean
  /** Phones: opens the left panel as a sheet. */
  onOpenPanel?: () => void
}

const VIEW_MODES: AgendaView[] = ["day", "week", "month"]
const VIEW_LABEL: Record<AgendaView, AgendaTranslationKey> = { day: "agendaViewDay", week: "agendaViewWeek", month: "agendaViewMonth" }

const capitalizeFirst = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1)

/** "December 2026", "Tue, 8 Dec", "7 – 13 Dec" / "28 Dec – 3 Jan" (weeks start on Monday, like the grid). */
export function rangeTitle(view: AgendaView, date: Date, locale: Parameters<typeof format>[2]): string {
  if (view === "month") return capitalizeFirst(format(date, "LLLL yyyy", locale))
  if (view === "day") return capitalizeFirst(format(date, "EEE, d MMM", locale))
  const start = startOfWeek(date)
  const end = addDays(start, 6)
  return start.getMonth() === end.getMonth()
    ? `${format(start, "d", locale)} – ${format(end, "d MMM", locale)}`
    : `${format(start, "d MMM", locale)} – ${format(end, "d MMM", locale)}`
}

const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}

const squareButton =
  "flex size-8 shrink-0 items-center justify-center rounded-lg border border-neutral-50 bg-white text-neutral-500 transition-colors hover:bg-neutral-10"

/** Today, prev/next, range title, time zone, view switch, refresh. */
function CalendarToolbarImpl({
  view,
  date,
  onToday,
  onPrev,
  onNext,
  onViewChange,
  showViewSwitch,
  onRefresh,
  isRefreshing,
  onOpenPanel,
}: CalendarToolbarProps) {
  const { t, language } = useAgendaT()
  const locale = useMemo(() => ({ locale: DATE_FNS_LOCALE[language] }), [language])
  const { city, gmt } = useMemo(() => {
    const zone = browserZone()
    return { city: timeZoneCity(zone), gmt: timeZoneOffset(zone) }
  }, [])

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-1.5">
        {onOpenPanel && (
          <button type="button" onClick={onOpenPanel} aria-label={t("agendaPanelExpand")} className={squareButton}>
            <SidebarRight size={16} aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={onToday}
          className="h-8 shrink-0 rounded border border-neutral-50 bg-white px-3 text-body-12 font-semibold text-neutral-700 transition-colors hover:bg-neutral-10"
        >
          {t("agendaToday")}
        </button>
        <button type="button" onClick={onPrev} aria-label={t("agendaPrev")} className={squareButton}>
          <ArrowLeft2 size={14} aria-hidden />
        </button>
        <button type="button" onClick={onNext} aria-label={t("agendaNext")} className={squareButton}>
          <ArrowRight2 size={14} aria-hidden />
        </button>
        <span className="ml-1 truncate text-body-16 font-semibold text-neutral-800" data-testid="agenda-range-title">
          {rangeTitle(view, date, locale)}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <span
          role="note"
          aria-label={t("agendaTimeZone", { zone: `${city} ${gmt}` })}
          title={t("agendaTimeZone", { zone: `${city} ${gmt}` })}
          className="flex h-8 min-w-0 items-center gap-1.5 rounded border border-neutral-50 bg-white px-2.5 text-body-12 text-neutral-700"
        >
          <Global size={14} className="shrink-0 text-neutral-500" aria-hidden />
          <span className="min-w-0 max-w-[120px] truncate font-semibold">{city}</span>
          <span className="hidden text-neutral-400 sm:inline">{gmt}</span>
        </span>

        {showViewSwitch && (
          <div role="group" aria-label={t("agendaViewSwitch")} className="flex h-8 items-center rounded border border-neutral-50 p-0.5 text-body-12">
            {VIEW_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view === mode}
                onClick={() => onViewChange(mode)}
                className={cn(
                  "h-[26px] rounded-[3px] px-2.5 font-medium transition-colors",
                  view === mode ? "bg-neutral-10 text-neutral-900" : "text-neutral-400 hover:text-neutral-700"
                )}
              >
                {t(VIEW_LABEL[mode])}
              </button>
            ))}
          </div>
        )}

        <button type="button" onClick={onRefresh} disabled={isRefreshing} aria-label={t("agendaRefresh")} className={squareButton}>
          <Refresh2 size={16} className={cn(isRefreshing && "animate-spin")} aria-hidden />
        </button>
      </div>
    </div>
  )
}

export const CalendarToolbar = memo(CalendarToolbarImpl)
