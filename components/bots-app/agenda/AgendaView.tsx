"use client"

import { useSession } from "next-auth/react"
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import {
  cancelAgendaEventAction,
  createAgendaEventAction,
  createBookingPageAction,
  loadAgendaMembersAction,
  updateAgendaEventAction,
  updateBookingPageAction,
} from "actions/attende/calendar"
import { showToast } from "app/utils/showToast"
import { Sheet, SheetContent, SheetTitle } from "components/ui/sheet"
import { addDays, rangeOf } from "lib/attende/calendar/model"
import type { AgendaBookingPage, AgendaEvent, AgendaEventInput, AgendaView as View, BookingPageInput, CalendarMember } from "lib/attende/calendar/types"
import type { AgendaTranslationKey } from "lib/i18n/translations/attende/agenda"
import { BookingPageEditor } from "./BookingPageEditor"
import { type AgendaLeftTab, CalendarLeftPanel, type LeftPanelContentProps, LeftPanelBody, LeftPanelTabBar } from "./CalendarLeftPanel"
import { CalendarPageHeader } from "./CalendarPageHeader"
import { CalendarToolbar } from "./CalendarToolbar"
import { CalendarWeekGrid } from "./CalendarWeekGrid"
import { type ColleaguesDayPerson, ColleaguesDayView } from "./ColleaguesDayView"
import { EventDialog } from "./EventDialog"
import { PeopleTab, type PeopleTabMe } from "./panel/PeopleTab"
import { useAgendaData } from "./useAgendaData"
import { useAgendaT } from "./useAgendaT"
import { useBookingPages } from "./useBookingPages"
import { usePeopleSelection } from "./usePeopleSelection"

const NARROW_QUERY = "(max-width: 767px)"
const subscribeNarrow = (onChange: () => void) => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => undefined
  const mq = window.matchMedia(NARROW_QUERY)
  mq.addEventListener("change", onChange)
  return () => mq.removeEventListener("change", onChange)
}
const narrowNow = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(NARROW_QUERY).matches

/**
 * Phone width, read from `matchMedia` on the first client render (so a phone never starts on the week
 * view). The server snapshot is "wide"; after hydration React re-reads the real width.
 */
const useIsNarrow = () => useSyncExternalStore(subscribeNarrow, narrowNow, () => false)

const errorKeyOf = (res: { reference?: string }): AgendaTranslationKey =>
  res.reference === "EVENT_NOT_EDITABLE" ? "agendaNotEditable" : res.reference === "LOCATION_INVALID" ? "agendaLocationInvalid" : "agendaSaveError"
const pageErrorKeyOf = (res: { reference?: string }): AgendaTranslationKey =>
  res.reference === "PAGE_NOT_FOUND" ? "agendaPageNotFound" : res.reference === "LOCATION_INVALID" ? "agendaLocationInvalid" : "agendaPageSaveError"

/** `pages` (the `?tab=pages` entry) opens the Booking tab of the left panel. */
export type AgendaTab = "calendar" | "pages"

type DialogState = { event: AgendaEvent } | { event: null; start: Date; end?: Date; allDay?: boolean; memberIds?: string[] }

/**
 * Agenda page: header, then the left panel (month, people, booking pages) next to the toolbar and the
 * FullCalendar grid. Fills the height under the app shell; the grid scrolls inside. Phones: day view
 * only, and the left panel opens as a bottom sheet.
 */
export function AgendaView({ initialTab = "calendar" }: { initialTab?: AgendaTab }) {
  const { t } = useAgendaT()
  const narrow = useIsNarrow()
  const [choice, setChoice] = useState<View>("week")
  const view: View = narrow ? "day" : choice
  const [date, setDate] = useState(() => new Date())
  const [panelOpen, setPanelOpen] = useState(true)
  const [leftTab, setLeftTab] = useState<AgendaLeftTab>(initialTab === "pages" ? "booking" : "month")
  const [sheetOpen, setSheetOpen] = useState(false)
  const [members, setMembers] = useState<CalendarMember[]>([])
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [pageEditor, setPageEditor] = useState<{ page: AgendaBookingPage | null } | null>(null)

  const { data: session, status: sessionStatus } = useSession()
  const myId = session?.user?.id ? String(session.user.id) : null
  // Before the session is known nothing is read; without a user id the selection is kept under "me".
  const sessionKnown = sessionStatus !== "loading"
  const people = usePeopleSelection(sessionKnown ? (myId ?? "me") : null)

  const { from, to } = useMemo(() => rangeOf(view, date), [view, date])
  // Me + the people shown in the People tab. The API reads no filter as everyone's events, so without
  // my id there is no filter. The first load waits for the saved selection (and the phone width).
  const memberIds = useMemo(() => (myId ? [myId, ...people.selection.shown.filter((id) => id !== myId)] : undefined), [myId, people.selection.shown])
  const { events, loading, failed, reload, replaceEvent } = useAgendaData({ from, to, memberIds, enabled: people.loaded })
  const me = useMemo<PeopleTabMe | null>(() => {
    if (!sessionKnown) return null
    const user = session?.user
    const fallback = { id: myId, name: user?.name ?? "", email: user?.email ?? "", image: user?.image ?? null }
    return (myId && members.find((m) => m.id === myId)) || fallback
  }, [members, myId, session?.user, sessionKnown])

  // "By person" columns: me first, then the shown people in their saved order.
  const columnPeople = useMemo<ColleaguesDayPerson[]>(() => {
    if (!me?.id) return []
    const byId = new Map(members.map((m) => [m.id, m]))
    const others = people.selection.shown
      .filter((id) => id !== me.id)
      .map((id) => byId.get(id))
      .filter((m): m is CalendarMember => Boolean(m))
      .map((m) => ({ ...m, me: false }))
    return [{ id: me.id, name: me.name, email: me.email, image: me.image, me: true }, ...others]
  }, [me, members, people.selection.shown])
  // The toggle exists in day view with 2+ people shown (not on phones); without that, the normal grid.
  const canByPerson = !narrow && view === "day" && columnPeople.length >= 2
  const [byPersonChoice, setByPersonChoice] = useState(false)
  const byPerson = canByPerson && byPersonChoice

  // Once the members are known, drop saved people who left the workspace so they do not count toward the caps.
  const { selection, loaded: selectionLoaded, update: updateSelection } = people
  useEffect(() => {
    if (!selectionLoaded || members.length === 0) return
    const ids = new Set(members.map((m) => m.id))
    const pinned = selection.pinned.filter((id) => ids.has(id))
    const shown = selection.shown.filter((id) => ids.has(id))
    if (pinned.length !== selection.pinned.length || shown.length !== selection.shown.length) updateSelection({ pinned, shown })
  }, [members, selection, selectionLoaded, updateSelection])
  const bookings = useBookingPages()

  // Server actions run one at a time in the browser: the member list (People tab, columns) waits for the
  // first events answer instead of making the calendar wait for it.
  const [membersRequested, setMembersRequested] = useState(false)
  useEffect(() => {
    if (membersRequested || !people.loaded || loading) return
    setMembersRequested(true)
    void loadAgendaMembersAction()
      .then((res) => res.success && setMembers(res.data))
      .catch(() => undefined)
  }, [membersRequested, people.loaded, loading])

  // Phones: `?tab=pages` opens the sheet on the Booking tab (once, when the width is known).
  const [sheetEntryDone, setSheetEntryDone] = useState(false)
  useEffect(() => {
    if (!narrow || sheetEntryDone) return
    setSheetEntryDone(true)
    if (initialTab === "pages") setSheetOpen(true)
  }, [narrow, sheetEntryDone, initialTab])

  const step = useCallback(
    (dir: 1 | -1) =>
      setDate((d) => (view === "month" ? new Date(d.getFullYear(), d.getMonth() + dir, 1) : addDays(d, dir * (view === "week" ? 7 : 1)))),
    [view]
  )
  const goPrev = useCallback(() => step(-1), [step])
  const goNext = useCallback(() => step(1), [step])
  const goToday = useCallback(() => setDate(new Date()), [])
  const refresh = useCallback(() => void reload(), [reload])

  const selectDate = useCallback(
    (day: Date) => {
      setDate(day)
      if (narrow) setSheetOpen(false)
    },
    [narrow]
  )

  const openNew = useCallback(
    (start: Date, end?: Date, allDay?: boolean, memberIds?: string[]) => setDialog({ event: null, start, end, allDay, memberIds }),
    []
  )
  // An all-day pick keeps the dialog's default end (one hour), used only if "all day" is turned off.
  const onCreate = useCallback((start: Date, end: Date, allDay: boolean) => openNew(start, allDay ? undefined : end, allDay), [openNew])
  const onOpen = useCallback((event: AgendaEvent) => setDialog({ event }), [])
  const onCreateWith = useCallback((start: Date, end: Date, memberIds: string[]) => openNew(start, end, false, memberIds), [openNew])
  const hidePerson = useCallback(
    (id: string) => updateSelection({ pinned: selection.pinned, shown: selection.shown.filter((s) => s !== id) }),
    [selection, updateSelection]
  )

  const onMove = useCallback(
    async (event: AgendaEvent, start: Date, end: Date | null, allDay: boolean): Promise<boolean> => {
      // Same payloads as the event dialog: all-day sends the local midnight and no end.
      const input: AgendaEventInput =
        allDay || !end ? { start: start.toISOString(), allDay: true } : { start: start.toISOString(), end: end.toISOString(), allDay: false }
      const res = await updateAgendaEventAction(event.id, input).catch(() => ({ success: false as const, reference: undefined }))
      if (!res.success) {
        showToast("error", t(errorKeyOf(res)))
        return false
      }
      replaceEvent(res.data)
      return true
    },
    [replaceEvent, t]
  )

  const saveEvent = async (input: AgendaEventInput, id?: string): Promise<AgendaTranslationKey | null> => {
    try {
      const res = id ? await updateAgendaEventAction(id, input) : await createAgendaEventAction(input)
      if (!res.success) return errorKeyOf(res)
      await reload()
      return null
    } catch {
      return "agendaSaveError"
    }
  }
  // The error shows once, inline in the dialog (no toast).
  const cancelEvent = async (id: string): Promise<AgendaTranslationKey | null> => {
    try {
      const res = await cancelAgendaEventAction(id)
      if (!res.success) return res.reference === "EVENT_NOT_EDITABLE" ? "agendaNotEditable" : "agendaCancelError"
      await reload()
      return null
    } catch {
      return "agendaCancelError"
    }
  }
  const savePage = async (input: BookingPageInput, id?: string): Promise<AgendaTranslationKey | null> => {
    try {
      const res = id ? await updateBookingPageAction(id, input) : await createBookingPageAction(input)
      if (!res.success) return pageErrorKeyOf(res)
      await bookings.reload()
      return null
    } catch {
      return "agendaPageSaveError"
    }
  }

  const togglePanel = useCallback(() => setPanelOpen((o) => !o), [])
  const editPage = useCallback((page: AgendaBookingPage | null) => setPageEditor({ page }), [])

  const leftContent: LeftPanelContentProps = {
    monthProps: { date, view, onSelectDate: selectDate },
    peopleSlot: <PeopleTab me={me} members={members} selection={people.selection} onChange={people.update} />,
    bookingProps: {
      pages: bookings.pages,
      status: bookings.status,
      ensureLoaded: bookings.ensureLoaded,
      reload: bookings.reload,
      onEdit: editPage,
      onUpdated: bookings.replacePage,
    },
  }
  const draft = dialog && "start" in dialog ? dialog : null

  return (
    <>
      {/* The screen minus the phone header and tab bar (7rem), like the inbox: no page scroll, the grid scrolls inside. */}
      <div className="flex h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] min-h-[480px] w-full flex-col gap-3 bg-white p-3 md:px-4 md:pt-3.5 lg:h-dvh">
        <CalendarPageHeader onNewEvent={() => openNew(new Date())} />

        <div className="flex min-h-0 flex-1 gap-3">
          {!narrow && <CalendarLeftPanel open={panelOpen} tab={leftTab} onToggle={togglePanel} onTabChange={setLeftTab} {...leftContent} />}

          <section className="flex min-w-0 flex-1 flex-col gap-2.5">
            <CalendarToolbar
              view={view}
              date={date}
              onToday={goToday}
              onPrev={goPrev}
              onNext={goNext}
              onViewChange={setChoice}
              showViewSwitch={!narrow}
              onRefresh={refresh}
              isRefreshing={loading}
              onOpenPanel={narrow ? () => setSheetOpen(true) : undefined}
              byPerson={canByPerson ? { on: byPerson, onChange: setByPersonChoice } : undefined}
            />
            {failed && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-lg border border-error-lighter bg-error-clean px-3 py-2 text-body-12 text-error-darkest"
              >
                <span>{t("agendaLoadError")}</span>
                <button type="button" onClick={refresh} className="shrink-0 font-semibold underline underline-offset-2">
                  {t("agendaRetry")}
                </button>
              </div>
            )}
            <div aria-busy={loading || undefined} className="min-h-0 flex-1 overflow-hidden rounded-lg border border-neutral-border">
              {byPerson ? (
                <ColleaguesDayView date={date} people={columnPeople} events={events} onOpen={onOpen} onCreate={onCreateWith} onHidePerson={hidePerson} />
              ) : (
                <CalendarWeekGrid view={view} date={date} events={events} onCreate={onCreate} onOpen={onOpen} onMove={onMove} />
              )}
            </div>
          </section>
        </div>
      </div>

      {narrow && (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" aria-describedby={undefined} className="flex max-h-[85dvh] flex-col gap-3 rounded-t-modal px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
            <SheetTitle className="sr-only">{t("agendaPanelLabel")}</SheetTitle>
            <LeftPanelTabBar tab={leftTab} onTabChange={setLeftTab} />
            <div className="min-h-0 overflow-y-auto rounded-lg bg-neutral-10 p-2.5">
              <LeftPanelBody tab={leftTab} {...leftContent} />
            </div>
          </SheetContent>
        </Sheet>
      )}

      {dialog && (
        <EventDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          event={dialog.event}
          initialStart={draft?.start}
          initialEnd={draft?.end}
          initialAllDay={draft?.allDay}
          initialMemberIds={draft?.memberIds}
          members={members}
          onSave={saveEvent}
          onCancelEvent={cancelEvent}
        />
      )}
      {pageEditor && (
        <BookingPageEditor open onOpenChange={(open) => !open && setPageEditor(null)} page={pageEditor.page} members={members} onSave={savePage} />
      )}
    </>
  )
}
