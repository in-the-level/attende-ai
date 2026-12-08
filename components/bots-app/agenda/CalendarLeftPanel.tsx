"use client"

import { getISOWeek } from "date-fns"
import { Calendar, Link1, Profile2User, SidebarLeft, SidebarRight } from "iconsax-react"
import { memo, type ReactNode } from "react"
import { TooltipWrapper } from "components/ui/tooltip"
import { cn } from "@/lib/utils"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { BookingTab, type BookingTabProps } from "./panel/BookingTab"
import { MonthTab, type MonthTabProps } from "./panel/MonthTab"
import { useAgendaT } from "./useAgendaT"

export type AgendaLeftTab = "month" | "people" | "booking"

/** `short` is the phone sheet's label under the icon; the full `label` stays the accessible name. */
const TABS: { id: AgendaLeftTab; label: AgendaTranslationKey; short: AgendaTranslationKey; Icon: typeof Calendar }[] = [
  { id: "month", label: "agendaPanelTabMonth", short: "agendaPanelTabMonth", Icon: Calendar },
  { id: "people", label: "agendaPanelTabPeople", short: "agendaPanelTabPeople", Icon: Profile2User },
  { id: "booking", label: "agendaPanelTabBooking", short: "agendaPanelTabBookingShort", Icon: Link1 },
]

const INTL_LOCALE = { english: "en-US", portuguese: "pt-BR", spanish: "es" } as const

export type LeftPanelContentProps = {
  monthProps: MonthTabProps
  /** The People tab's body (filled by the people list). */
  peopleSlot: ReactNode
  bookingProps: BookingTabProps
}

export type CalendarLeftPanelProps = LeftPanelContentProps & {
  open: boolean
  tab: AgendaLeftTab
  onToggle: () => void
  onTabChange: (tab: AgendaLeftTab) => void
}

/** Title + meta of the open tab ("December · Week 50", "Booking pages · 3 pages"). */
function useTabHeading(tab: AgendaLeftTab, props: LeftPanelContentProps) {
  const { t, language } = useAgendaT()
  if (tab === "month") {
    const date = props.monthProps.date
    return {
      title: new Intl.DateTimeFormat(INTL_LOCALE[language] ?? "en-US", { month: "long" }).format(date),
      meta: t("agendaWeekNumber", { n: getISOWeek(date) }),
    }
  }
  if (tab === "people") return { title: t("agendaPanelTabPeople"), meta: "" }
  const { status, pages } = props.bookingProps
  return { title: t("agendaPanelTabBooking"), meta: status === "ready" ? t("agendaPagesCount", { count: pages.length }) : "" }
}

/**
 * The open tab's heading and body — shared by the desktop panel and the mobile sheet. `headerAction`
 * sits at the end of the heading row (the desktop panel's collapse button).
 */
export function LeftPanelBody({ tab, headerAction, ...props }: LeftPanelContentProps & { tab: AgendaLeftTab; headerAction?: ReactNode }) {
  const heading = useTabHeading(tab, props)
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex min-h-[26px] items-center gap-2 pl-1">
        <h2 className="min-w-0 truncate text-body-14 font-semibold text-neutral-800 first-letter:uppercase">{heading.title}</h2>
        <span className="ml-auto shrink-0 text-body-11 text-neutral-400">{heading.meta}</span>
        {headerAction}
      </div>
      {tab === "month" && <MonthTab {...props.monthProps} />}
      {tab === "people" && props.peopleSlot}
      {tab === "booking" && <BookingTab {...props.bookingProps} />}
    </div>
  )
}

/** Mobile sheet tab switcher: icon over a short label. */
export function LeftPanelTabBar({ tab, onTabChange }: { tab: AgendaLeftTab; onTabChange: (tab: AgendaLeftTab) => void }) {
  const { t } = useAgendaT()
  return (
    <div role="tablist" aria-label={t("agendaPanelSections")} className="flex gap-1 rounded-lg bg-neutral-10 p-1">
      {TABS.map(({ id, label, short, Icon }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          aria-label={t(label)}
          onClick={() => onTabChange(id)}
          className={cn(
            "flex h-12 min-w-0 flex-auto flex-col items-center justify-center gap-0.5 rounded-md px-1 text-body-11 font-medium leading-tight",
            tab === id ? "bg-white text-primary-dark" : "text-neutral-500"
          )}
        >
          <Icon size={16} aria-hidden />
          <span className="max-w-full truncate">{t(short)}</span>
        </button>
      ))}
    </div>
  )
}

/**
 * Left column: 48px icon tab rail + collapsible 256px panel. Picking a tab opens the panel. The toggle is
 * at the top: "Collapse panel" at the end of the open panel's heading, "Open panel" at the top of the rail.
 */
function CalendarLeftPanelImpl({ open, tab, onToggle, onTabChange, ...content }: CalendarLeftPanelProps) {
  const { t } = useAgendaT()

  return (
    <aside aria-label={t("agendaPanelLabel")} className="flex shrink-0 overflow-hidden rounded-lg bg-neutral-10">
      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label={t("agendaPanelSections")}
        className={cn("flex w-12 flex-col items-center gap-1 border-r py-2", open ? "border-neutral-50" : "border-transparent")}
      >
        {!open && (
          <>
            <TooltipWrapper text={t("agendaPanelExpand")} side="right">
              <button
                type="button"
                onClick={onToggle}
                aria-expanded={false}
                aria-controls="agenda-left-panel"
                aria-label={t("agendaPanelExpand")}
                className="flex size-9 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white/70"
              >
                <SidebarRight size={16} aria-hidden />
              </button>
            </TooltipWrapper>
            <span aria-hidden className="my-0.5 h-px w-6 bg-neutral-50" />
          </>
        )}
        {TABS.map(({ id, label, Icon }) => {
          const active = open && tab === id
          return (
            <TooltipWrapper key={id} text={t(label)} side="right">
              <button
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={t(label)}
                onClick={() => {
                  onTabChange(id)
                  if (!open) onToggle()
                }}
                className={cn(
                  "flex size-9 items-center justify-center rounded-md transition-colors",
                  active ? "bg-white text-primary-dark" : "text-neutral-500 hover:bg-white/70"
                )}
              >
                <Icon size={18} aria-hidden />
              </button>
            </TooltipWrapper>
          )
        })}
      </div>

      {open && (
        <div id="agenda-left-panel" className="h-full w-64 overflow-y-auto px-2.5 py-3">
          <LeftPanelBody
            tab={tab}
            {...content}
            headerAction={
              <TooltipWrapper text={t("agendaPanelCollapse")}>
                <button
                  type="button"
                  onClick={onToggle}
                  aria-expanded
                  aria-controls="agenda-left-panel"
                  aria-label={t("agendaPanelCollapse")}
                  className="flex size-[26px] shrink-0 items-center justify-center rounded text-neutral-500 transition-colors hover:bg-white"
                >
                  <SidebarLeft size={14} aria-hidden />
                </button>
              </TooltipWrapper>
            }
          />
        </div>
      )}
    </aside>
  )
}

export const CalendarLeftPanel = memo(CalendarLeftPanelImpl)
