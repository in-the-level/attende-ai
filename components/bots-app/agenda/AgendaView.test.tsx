import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { showToast } from "app/utils/showToast"
import { addDays, rangeOf, startOfWeek } from "lib/attende/calendar/model"
import type { AgendaBookingPage, AgendaEvent } from "lib/attende/calendar/types"
import { AgendaView } from "./AgendaView"
import type { CalendarWeekGridProps } from "./CalendarWeekGrid"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))
jest.mock("app/utils/showToast", () => ({ showToast: jest.fn() }))
let mockSession: { data: { user: { id?: string; name?: string; email?: string } } | null; status: string }
jest.mock("next-auth/react", () => ({ useSession: () => mockSession }))
jest.mock("./BookingPageEditor", () => ({ BookingPageEditor: () => <div data-testid="page-editor" /> }))
const mockDialogResult = jest.fn()
const mockCreate = jest.fn()
const mockCancel = jest.fn()
jest.mock("./EventDialog", () => ({
  EventDialog: (p: {
    event: AgendaEvent | null
    initialStart?: Date
    initialMemberIds?: string[]
    onSave: (input: { title: string; start: string }, id?: string) => Promise<string | null>
    onCancelEvent: (id: string) => Promise<string | null>
  }) => (
    <div data-testid="event-dialog" data-members={p.initialMemberIds?.join(",")}>
      {p.event ? p.event.title : `new ${p.initialStart?.toISOString()}`}
      <button type="button" onClick={async () => mockDialogResult(await p.onSave({ title: "x", start: "2026-12-09T10:00:00.000Z" }))}>
        dialog save
      </button>
      <button type="button" onClick={async () => mockDialogResult(await p.onCancelEvent("e1"))}>
        dialog cancel
      </button>
    </div>
  ),
}))
jest.mock("./ColleaguesDayView", () => ({
  ColleaguesDayView: (p: { people: { id: string }[]; onCreate: (s: Date, e: Date, ids: string[]) => void }) => (
    <div data-testid="by-person" data-people={p.people.map((x) => x.id).join(",")}>
      <button type="button" onClick={() => p.onCreate(new Date(2099, 0, 1, 12), new Date(2099, 0, 1, 13), ["u2"])}>
        free slot
      </button>
    </div>
  ),
}))
const mockGrid = jest.fn()
jest.mock("./CalendarWeekGrid", () => ({
  CalendarWeekGrid: (p: CalendarWeekGridProps) => {
    mockGrid(p)
    return (
      <div data-testid="grid" data-view={p.view}>
        {p.events.map((e) => (
          <span key={e.id}>{e.title}</span>
        ))}
      </div>
    )
  },
}))
const mockLoad = jest.fn()
const ME = ["me1"]
const mockMembers = [
  { id: "me1", name: "Ana Souza", email: "ana@acme.test", image: null },
  { id: "u2", name: "Bruno Lima", email: "bruno@acme.test", image: null },
]
const mockUpdate = jest.fn()
const mockLoadPages = jest.fn()
jest.mock("actions/attende/calendar", () => ({
  loadAgendaEventsAction: (...a: unknown[]) => mockLoad(...a),
  loadAgendaMembersAction: async () => ({ success: true, data: mockMembers }),
  createAgendaEventAction: (...a: unknown[]) => mockCreate(...a),
  updateAgendaEventAction: (...a: unknown[]) => mockUpdate(...a),
  cancelAgendaEventAction: (...a: unknown[]) => mockCancel(...a),
  loadBookingPagesAction: (...a: unknown[]) => mockLoadPages(...a),
  createBookingPageAction: jest.fn(),
  updateBookingPageAction: jest.fn(),
  deleteBookingPageAction: jest.fn(),
}))

/** Renders and lets the first loads settle. */
const renderView = async (ui: React.ReactElement) => {
  render(ui)
  await act(async () => {
    await Promise.resolve()
  })
}
const lastGrid = (): CalendarWeekGridProps => mockGrid.mock.calls[mockGrid.mock.calls.length - 1][0]

const deferred = <T,>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}
const nextWeekDay = () => addDays(startOfWeek(new Date()), 9)
const nextWeekEvent = (id: string, title: string): AgendaEvent => ({
  id,
  title,
  start: new Date(nextWeekDay().setHours(10, 0, 0, 0)).toISOString(),
  end: null,
  allDay: false,
  location: null,
  ownerId: "u1",
  memberIds: ["u1"],
  guests: [],
  origin: "team",
  editable: true,
  busyOnly: false,
})
const page: AgendaBookingPage = {
  id: "a".repeat(24),
  token: "tok",
  title: "Intro call",
  durationMinutes: 30,
  timezone: "America/Sao_Paulo",
  isActive: true,
  location: { kind: "jsynq_video" },
  availability: [{ day: 1, windows: [{ start: "09:00", end: "17:00" }] }],
  bufferMinutes: 0,
  maxBookingsPerDay: null,
  maxAdvance: { value: 30, unit: "days" },
  ownerId: "b".repeat(24),
  memberIds: [],
  crm: null,
  publicUrl: "https://attende.test/agendar/tok",
}

const setNarrow = (narrow: boolean) => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: narrow ? () => ({ matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() }) : undefined,
  })
}

beforeEach(() => {
  jest.clearAllMocks()
  window.localStorage.clear()
  mockSession = { data: { user: { id: "me1", name: "Ana Souza", email: "ana@acme.test" } }, status: "authenticated" }
  setNarrow(false)
  mockLoad.mockResolvedValue({ success: true, data: [] })
  mockLoadPages.mockResolvedValue({ success: true, data: [page] })
})

describe("AgendaView", () => {
  it("renders the header and toolbar and loads the week on screen", async () => {
    await renderView(<AgendaView />)
    expect(screen.getByRole("heading", { name: "Agenda" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /New event/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Previous" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument()
    expect(screen.getByRole("note", { name: /Time zone:/ })).toBeInTheDocument()
    const week = rangeOf("week", new Date())
    await waitFor(() => expect(mockLoad).toHaveBeenCalledWith(week.from, week.to, ME))
    expect(lastGrid().view).toBe("week")
  })

  it("switches view and loads that view's range", async () => {
    await renderView(<AgendaView />)
    const views = screen.getByRole("group", { name: "Calendar view" })
    await userEvent.click(within(views).getByRole("button", { name: "Month" }))
    const month = rangeOf("month", new Date())
    await waitFor(() => expect(mockLoad).toHaveBeenLastCalledWith(month.from, month.to, ME))
    expect(lastGrid().view).toBe("month")
    expect(within(views).getByRole("button", { name: "Month" })).toHaveAttribute("aria-pressed", "true")

    await userEvent.click(within(views).getByRole("button", { name: "Day" }))
    const day = rangeOf("day", new Date())
    await waitFor(() => expect(mockLoad).toHaveBeenLastCalledWith(day.from, day.to, ME))
  })

  it("prev/next move by the view and Today comes back", async () => {
    await renderView(<AgendaView />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    const next = rangeOf("week", addDays(new Date(), 7))
    await waitFor(() => expect(mockLoad).toHaveBeenLastCalledWith(next.from, next.to, ME))
    await userEvent.click(screen.getByRole("button", { name: "Today" }))
    const week = rangeOf("week", new Date())
    await waitFor(() => expect(mockLoad).toHaveBeenLastCalledWith(week.from, week.to, ME))
  })

  it("ignores a stale load that resolves after a newer one", async () => {
    const first = deferred<unknown>()
    const second = deferred<unknown>()
    mockLoad.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    render(<AgendaView />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(mockLoad).toHaveBeenCalledTimes(2)
    await act(async () => second.resolve({ success: true, data: [nextWeekEvent("n", "Newer")] }))
    await act(async () => first.resolve({ success: true, data: [nextWeekEvent("o", "Older")] }))
    expect(screen.getByText("Newer")).toBeInTheDocument()
    expect(screen.queryByText("Older")).not.toBeInTheDocument()
  })

  it("a day picked in the mini month moves the grid", async () => {
    await renderView(<AgendaView />)
    const panel = screen.getByRole("complementary", { name: "Calendar panel" })
    await userEvent.click(within(panel).getByRole("gridcell", { name: "15" }))
    const picked = lastGrid().date
    expect(picked.getDate()).toBe(15)
    const range = rangeOf("week", picked)
    await waitFor(() => expect(mockLoad).toHaveBeenLastCalledWith(range.from, range.to, ME))
  })

  it("collapses and reopens the left panel", async () => {
    await renderView(<AgendaView />)
    await userEvent.click(screen.getByRole("button", { name: "Collapse panel" }))
    expect(screen.queryByRole("gridcell", { name: "15" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Open panel" }))
    expect(screen.getByRole("gridcell", { name: "15" })).toBeInTheDocument()
  })

  it("the pages entry opens the Booking tab with the booking pages", async () => {
    await renderView(<AgendaView initialTab="pages" />)
    expect(await screen.findByText("Intro call")).toBeInTheDocument()
    expect(mockLoadPages).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("tab", { name: "Booking pages" })).toHaveAttribute("aria-selected", "true")
    await userEvent.click(screen.getByRole("button", { name: "Edit: Intro call" }))
    expect(screen.getByTestId("page-editor")).toBeInTheDocument()
  })

  it("a timed move sends start and end, and swaps in the server copy", async () => {
    const ev = nextWeekEvent("e1", "Standup")
    mockLoad.mockResolvedValue({ success: true, data: [ev] })
    mockUpdate.mockResolvedValue({ success: true, data: { ...ev, title: "Standup (moved)" } })
    await renderView(<AgendaView />)
    await screen.findByText("Standup")
    const start = new Date(2026, 11, 9, 11, 0)
    const end = new Date(2026, 11, 9, 12, 0)
    let ok: boolean | void = undefined
    await act(async () => {
      ok = await lastGrid().onMove(ev, start, end, false)
    })
    expect(ok).toBe(true)
    expect(mockUpdate).toHaveBeenCalledWith("e1", { start: start.toISOString(), end: end.toISOString(), allDay: false })
    expect(screen.getByText("Standup (moved)")).toBeInTheDocument()
  })

  it("an all-day move sends the day's midnight and no end, like the dialog", async () => {
    const ev = nextWeekEvent("e1", "Offsite")
    mockUpdate.mockResolvedValue({ success: true, data: { ...ev, allDay: true } })
    await renderView(<AgendaView />)
    const day = new Date(2026, 11, 10)
    await act(async () => {
      await lastGrid().onMove(ev, day, null, true)
    })
    expect(mockUpdate).toHaveBeenCalledWith("e1", { start: day.toISOString(), allDay: true })
  })

  it("a refused move shows the error toast and reverts", async () => {
    const ev = nextWeekEvent("e1", "Standup")
    mockUpdate.mockResolvedValue({ success: false, status: 403, reference: "EVENT_NOT_EDITABLE" })
    await renderView(<AgendaView />)
    let ok: boolean | void = undefined
    await act(async () => {
      ok = await lastGrid().onMove(ev, new Date(), new Date(Date.now() + 3600_000), false)
    })
    expect(ok).toBe(false)
    expect(showToast).toHaveBeenCalledWith("error", expect.stringMatching(/./))
  })

  it("a range picked on the grid opens a new event at that start", async () => {
    await renderView(<AgendaView />)
    const start = new Date(2026, 11, 9, 14, 0)
    act(() => lastGrid().onCreate(start, new Date(2026, 11, 9, 15, 0), false))
    expect(screen.getByTestId("event-dialog")).toHaveTextContent(`new ${start.toISOString()}`)
  })

  it("phones: day view only, no view switch, the panel opens as a sheet", async () => {
    setNarrow(true)
    await renderView(<AgendaView />)
    await waitFor(() => expect(lastGrid().view).toBe("day"))
    const day = rangeOf("day", new Date())
    await waitFor(() => expect(mockLoad).toHaveBeenLastCalledWith(day.from, day.to, ME))
    expect(screen.queryByRole("group", { name: "Calendar view" })).not.toBeInTheDocument()
    expect(screen.queryByRole("complementary", { name: "Calendar panel" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Open panel" }))
    const sheet = await screen.findByRole("dialog")
    expect(within(sheet).getByRole("tab", { name: "Month" })).toHaveAttribute("aria-selected", "true")
  })
  it("phones never load the week range first", async () => {
    setNarrow(true)
    await renderView(<AgendaView />)
    const day = rangeOf("day", new Date())
    await waitFor(() => expect(mockLoad).toHaveBeenCalledWith(day.from, day.to, ME))
    const week = rangeOf("week", new Date())
    expect(mockLoad).not.toHaveBeenCalledWith(week.from, week.to, expect.anything())
  })

  it("loads me plus the people saved as shown, and nothing before the session is known", async () => {
    window.localStorage.setItem("attende.agenda.people.me1", JSON.stringify({ pinned: ["u2"], shown: ["u2"] }))
    mockSession = { data: null, status: "loading" }
    const { rerender } = render(<AgendaView />)
    await act(async () => {
      await Promise.resolve()
    })
    expect(mockLoad).not.toHaveBeenCalled()
    mockSession = { data: { user: { id: "me1" } }, status: "authenticated" }
    rerender(<AgendaView />)
    const week = rangeOf("week", new Date())
    await waitFor(() => expect(mockLoad).toHaveBeenCalledWith(week.from, week.to, ["me1", "u2"]))
    expect(mockLoad).toHaveBeenCalledTimes(1)
  })

  it("without a user id there is no filter (everyone's events)", async () => {
    mockSession = { data: { user: {} }, status: "authenticated" }
    await renderView(<AgendaView />)
    const week = rangeOf("week", new Date())
    await waitFor(() => expect(mockLoad).toHaveBeenCalledWith(week.from, week.to, undefined))
    await userEvent.click(screen.getByRole("tab", { name: "People" }))
    expect(screen.getByRole("checkbox", { name: "Show Me on the calendar" })).toHaveAttribute("aria-checked", "true")
  })

  it("drops saved people who left the workspace once the members load", async () => {
    window.localStorage.setItem("attende.agenda.people.me1", JSON.stringify({ pinned: ["gone", "u2"], shown: ["gone", "u2"] }))
    await renderView(<AgendaView />)
    const week = rangeOf("week", new Date())
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem("attende.agenda.people.me1")!)).toEqual({ pinned: ["u2"], shown: ["u2"] }))
    await waitFor(() => expect(mockLoad).toHaveBeenLastCalledWith(week.from, week.to, ["me1", "u2"]))
  })

  it("showing a person in the People tab reloads with their id", async () => {
    window.localStorage.setItem("attende.agenda.people.me1", JSON.stringify({ pinned: ["u2"], shown: [] }))
    await renderView(<AgendaView />)
    const week = rangeOf("week", new Date())
    await waitFor(() => expect(mockLoad).toHaveBeenLastCalledWith(week.from, week.to, ME))
    await userEvent.click(screen.getByRole("tab", { name: "People" }))
    await userEvent.click(await screen.findByRole("checkbox", { name: "Show Bruno Lima on the calendar" }))
    await waitFor(() => expect(mockLoad).toHaveBeenLastCalledWith(week.from, week.to, ["me1", "u2"]))
    expect(JSON.parse(window.localStorage.getItem("attende.agenda.people.me1")!)).toEqual({ pinned: ["u2"], shown: ["u2"] })
  })

  describe("By person", () => {
    const toDay = async () => {
      const views = screen.getByRole("group", { name: "Calendar view" })
      await userEvent.click(within(views).getByRole("button", { name: "Day" }))
    }

    it("is offered only in day view with 2+ people shown", async () => {
      window.localStorage.setItem("attende.agenda.people.me1", JSON.stringify({ pinned: ["u2"], shown: ["u2"] }))
      await renderView(<AgendaView />)
      await waitFor(() => expect(mockLoad).toHaveBeenCalled())
      expect(screen.queryByRole("button", { name: "By person" })).not.toBeInTheDocument()
      await toDay()
      expect(await screen.findByRole("button", { name: "By person" })).toHaveAttribute("aria-pressed", "false")
    })

    it("is not offered with only me shown", async () => {
      await renderView(<AgendaView />)
      await toDay()
      expect(screen.queryByRole("button", { name: "By person" })).not.toBeInTheDocument()
    })

    it("shows the columns (me first), creates with the people preselected, and gives way to the grid off day view", async () => {
      window.localStorage.setItem("attende.agenda.people.me1", JSON.stringify({ pinned: ["u2"], shown: ["u2"] }))
      await renderView(<AgendaView />)
      await toDay()
      await userEvent.click(await screen.findByRole("button", { name: "By person" }))
      expect(screen.getByTestId("by-person")).toHaveAttribute("data-people", "me1,u2")
      expect(screen.queryByTestId("grid")).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole("button", { name: "free slot" }))
      expect(screen.getByTestId("event-dialog")).toHaveAttribute("data-members", "u2")

      const views = screen.getByRole("group", { name: "Calendar view" })
      await userEvent.click(within(views).getByRole("button", { name: "Week" }))
      expect(screen.getByTestId("grid")).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "By person" })).not.toBeInTheDocument()
      await toDay()
      expect(screen.getByTestId("by-person")).toBeInTheDocument()
    })
  })

  it("a rejected save turns into the generic save error", async () => {
    mockCreate.mockRejectedValue(new Error("network"))
    mockDialogResult.mockClear()
    await renderView(<AgendaView />)
    await userEvent.click(screen.getByRole("button", { name: /New event/ }))
    await userEvent.click(await screen.findByRole("button", { name: "dialog save" }))
    await waitFor(() => expect(mockDialogResult).toHaveBeenCalledWith("agendaSaveError"))
  })

  it("a refused cancel shows its error once, inline, with no toast", async () => {
    mockCancel.mockResolvedValue({ success: false, status: 500, reference: "X" })
    mockDialogResult.mockClear()
    ;(showToast as jest.Mock).mockClear()
    await renderView(<AgendaView />)
    await userEvent.click(screen.getByRole("button", { name: /New event/ }))
    await userEvent.click(await screen.findByRole("button", { name: "dialog cancel" }))
    await waitFor(() => expect(mockDialogResult).toHaveBeenCalledWith("agendaCancelError"))
    expect(showToast).not.toHaveBeenCalled()
  })
})
