"use client"

import { format } from "date-fns"
import { enUS } from "date-fns/locale"
import { ArrowLeft2, ArrowRight2, Global, People, Refresh2, SidebarRight } from "iconsax-react"
import { memo, useMemo } from "react"
import { cn } from "@/lib/utils"
import { addDays, startOfWeek } from "lib/attende/calendar/model"
import { timeZoneCity, timeZoneOffset } from "lib/attende/calendar/timeZoneLabels"
import type { AgendaView } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import type { Language } from "lib/i18n/translations/profile"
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
  /** Day view with 2+ people shown (not on phones): the "By person" toggle. Omitted hides it. */
  byPerson?: { on: boolean; onChange: (on: boolean) => void }
}

const VIEW_MODES: AgendaView[] = ["day", "week", "month"]
const VIEW_LABEL: Record<AgendaView, AgendaTranslationKey> = { day: "agendaViewDay", week: "agendaViewWeek", month: "agendaViewMonth" }

const capitalizeFirst = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1)

type RangePatterns = { day: string; sameMonth: [string, string]; dayMonth: string; dayMonthYear: string }

/** English puts the month first ("Dec 8 – 14"); Portuguese and Spanish the day ("8 – 14 dez."). */
const RANGE_PATTERNS: Record<"english" | "other", RangePatterns> = {
  english: { day: "EEE, MMM d", sameMonth: ["MMM d", "d"], dayMonth: "MMM d", dayMonthYear: "MMM d, yyyy" },
  other: { day: "EEE, d MMM", sameMonth: ["d", "d MMM"], dayMonth: "d MMM", dayMonthYear: "d MMM yyyy" },
}

/**
 * "December 2026"; "Tue, Dec 8" / "Ter, 8 dez."; "Dec 7 – 13" / "7 – 13 dez."; across months "Dec 28 – Jan 3";
 * across years both ends carry the year (weeks start on Monday, like the grid).
 */
export function rangeTitle(view: AgendaView, date: Date, language: Language): string {
  const locale = { locale: DATE_FNS_LOCALE[language] ?? enUS }
  const p = RANGE_PATTERNS[language === "english" ? "english" : "other"]
  if (view === "month") return capitalizeFirst(format(date, "LLLL yyyy", locale))
  if (view === "day") return capitalizeFirst(format(date, p.day, locale))
  const start = startOfWeek(date)
  const end = addDays(start, 6)
  if (start.getFullYear() !== end.getFullYear()) return `${format(start, p.dayMonthYear, locale)} – ${format(end, p.dayMonthYear, locale)}`
  if (start.getMonth() === end.getMonth()) return `${format(start, p.sameMonth[0], locale)} – ${format(end, p.sameMonth[1], locale)}`
  return `${format(start, p.dayMonth, locale)} – ${format(end, p.dayMonth, locale)}`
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
  byPerson,
}: CalendarToolbarProps) {
  const { t, language } = useAgendaT()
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
          {rangeTitle(view, date, language)}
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

        {byPerson && (
          <button
            type="button"
            aria-pressed={byPerson.on}
            onClick={() => byPerson.onChange(!byPerson.on)}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded border px-2.5 text-body-12 font-semibold transition-colors",
              byPerson.on ? "border-primary-dark bg-neutral-10 text-neutral-900" : "border-neutral-50 bg-white text-neutral-700 hover:bg-neutral-10"
            )}
          >
            <People size={14} aria-hidden />
            {t("agendaByPerson")}
          </button>
        )}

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
