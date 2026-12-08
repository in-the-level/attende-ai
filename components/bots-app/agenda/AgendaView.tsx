"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { cancelAgendaEventAction, createAgendaEventAction, loadAgendaEventsAction, loadAgendaMembersAction, updateAgendaEventAction } from "actions/attende/calendar"
import { showToast } from "app/utils/showToast"
import { addDays, rangeOf } from "lib/attende/calendar/model"
import type { AgendaEvent, AgendaEventInput, AgendaView as View, CalendarMember } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { PageLayout } from "../ui/PageLayout"
import { actionClass } from "../ui/actionStyles"
import { BookingPagesList } from "./BookingPagesList"
import { CalendarGrid } from "./CalendarGrid"
import { EventDialog } from "./EventDialog"
import { useAgendaT } from "./useAgendaT"

const useIsNarrow = () => {
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return
    const mq = window.matchMedia("(max-width: 767px)")
    const update = () => setNarrow(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])
  return narrow
}

const errorKeyOf = (res: { status: number; reference?: string }): AgendaTranslationKey =>
  res.reference === "EVENT_NOT_EDITABLE" ? "agendaNotEditable" : res.reference === "LOCATION_INVALID" ? "agendaLocationInvalid" : "agendaSaveError"

export type AgendaTab = "calendar" | "pages"

export function AgendaView({ initialTab = "calendar" }: { initialTab?: AgendaTab }) {
  const { t, language } = useAgendaT()
  const narrow = useIsNarrow()
  const [tab, setTab] = useState<AgendaTab>(initialTab)
  const [choice, setChoice] = useState<"week" | "month" | "day">("week")
  const view: View = narrow ? "day" : choice
  const [anchor, setAnchor] = useState(() => new Date())
  const [members, setMembers] = useState<CalendarMember[]>([])
  const [filter, setFilter] = useState<string[]>([])
  const [events, setEvents] = useState<AgendaEvent[]>([])
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [dialog, setDialog] = useState<{ event: AgendaEvent | null; start?: Date } | null>(null)

  const { from, to } = useMemo(() => rangeOf(view, anchor), [view, anchor])

  // Only the latest request may write state: a slower, older response must not overwrite a newer range.
  const latest = useRef(0)
  const load = useCallback(async () => {
    const id = ++latest.current
    setLoading(true)
    const res = await loadAgendaEventsAction(from, to, filter.length ? filter : undefined)
    if (id !== latest.current) return
    setLoading(false)
    setFailed(!res.success)
    if (res.success) setEvents(res.data)
  }, [from, to, filter])

  useEffect(() => {
    void load()
  }, [load])
  useEffect(() => {
    void loadAgendaMembersAction().then((res) => res.success && setMembers(res.data))
  }, [])

  const step = (dir: 1 | -1) =>
    setAnchor((a) => (view === "month" ? new Date(a.getFullYear(), a.getMonth() + dir, 1) : addDays(a, dir * (view === "week" ? 7 : 1))))

  const save = async (input: AgendaEventInput, id?: string): Promise<AgendaTranslationKey | null> => {
    const res = id ? await updateAgendaEventAction(id, input) : await createAgendaEventAction(input)
    if (!res.success) return errorKeyOf(res)
    await load()
    return null
  }
  const cancel = async (id: string): Promise<AgendaTranslationKey | null> => {
    const res = await cancelAgendaEventAction(id)
    if (!res.success) {
      if (res.reference === "EVENT_NOT_EDITABLE") return "agendaNotEditable"
      showToast("error", t("agendaCancelError"))
      return "agendaCancelError"
    }
    await load()
    return null
  }

  const title = new Intl.DateTimeFormat(language === "portuguese" ? "pt-BR" : language === "spanish" ? "es" : "en", view === "day" ? { dateStyle: "full" } : { month: "long", year: "numeric" }).format(anchor)
  const toggle = (id: string) => setFilter((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))
  const chip = (on: boolean) => actionClass({ variant: on ? "primary" : "secondary", size: "sm" })

  return (
    <PageLayout
      title={t("agendaTitle")}
      subtitle={t("agendaSubtitle")}
      actions={
        tab === "calendar" ? (
          <button type="button" onClick={() => setDialog({ event: null, start: new Date() })} className={actionClass({ variant: "primary", size: "md" })}>
            {t("agendaNewEvent")}
          </button>
        ) : undefined
      }
    >
      <div role="group" aria-label={t("agendaTabsLabel")} className="mb-4 flex gap-1">
        <button type="button" aria-pressed={tab === "calendar"} onClick={() => setTab("calendar")} className={chip(tab === "calendar")}>
          {t("agendaTabCalendar")}
        </button>
        <button type="button" aria-pressed={tab === "pages"} onClick={() => setTab("pages")} className={chip(tab === "pages")}>
          {t("agendaTabPages")}
        </button>
      </div>
      {tab === "pages" ? (
        <BookingPagesList members={members} />
      ) : (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-label={t("agendaPrev")} onClick={() => step(-1)} className={actionClass({ variant: "secondary", size: "sm" })}>
            ‹
          </button>
          <button type="button" onClick={() => setAnchor(new Date())} className={actionClass({ variant: "secondary", size: "sm" })}>
            {t("agendaToday")}
          </button>
          <button type="button" aria-label={t("agendaNext")} onClick={() => step(1)} className={actionClass({ variant: "secondary", size: "sm" })}>
            ›
          </button>
          <h2 className="mx-2 text-body-16 font-semibold capitalize text-neutral-900">{title}</h2>
          {!narrow && (
            <div role="group" aria-label={t("agendaViewSwitch")} className="ml-auto flex gap-1">
              <button type="button" aria-pressed={choice === "week"} onClick={() => setChoice("week")} className={chip(choice === "week")}>
                {t("agendaViewWeek")}
              </button>
              <button type="button" aria-pressed={choice === "month"} onClick={() => setChoice("month")} className={chip(choice === "month")}>
                {t("agendaViewMonth")}
              </button>
            </div>
          )}
        </div>
        {members.length > 0 && (
          <div role="group" aria-label={t("agendaFilterLabel")} className="flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={filter.length === 0} onClick={() => setFilter([])} className={chip(filter.length === 0)}>
              {t("agendaFilterEveryone")}
            </button>
            {members.map((m) => (
              <button key={m.id} type="button" aria-pressed={filter.includes(m.id)} onClick={() => toggle(m.id)} className={chip(filter.includes(m.id))}>
                {m.name || m.email}
              </button>
            ))}
          </div>
        )}
        {failed && (
          <div role="alert" className="flex items-center gap-3 text-body-14 text-error-dark">
            {t("agendaLoadError")}
            <button type="button" onClick={() => void load()} className={actionClass({ variant: "secondary", size: "sm" })}>
              {t("agendaRetry")}
            </button>
          </div>
        )}
        <div aria-busy={loading || undefined} className={loading ? "opacity-70 transition-opacity" : undefined}>
          <CalendarGrid events={events} view={view} anchor={anchor} onEventClick={(event) => setDialog({ event })} onSlotClick={(start) => setDialog({ event: null, start })} onDayOpen={(day) => { setAnchor(day); setChoice("day") }} />
        </div>
      </div>
      )}
      {dialog && <EventDialog open onOpenChange={(open) => !open && setDialog(null)} event={dialog.event} initialStart={dialog.start} members={members} onSave={save} onCancelEvent={cancel} />}
    </PageLayout>
  )
}
