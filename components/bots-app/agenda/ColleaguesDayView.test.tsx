import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AgendaEvent } from "lib/attende/calendar/types"
import { ColleaguesDayView, type ColleaguesDayPerson } from "./ColleaguesDayView"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))

// A day well in the future: "never before now" trims nothing.
const day = new Date(2099, 2, 10)
const at = (h: number, m = 0) => new Date(2099, 2, 10, h, m).toISOString()
const event = (id: string, ownerId: string, from: [number, number], to: [number, number], extra: Partial<AgendaEvent> = {}): AgendaEvent => ({
  id,
  title: `Meeting ${id}`,
  start: at(...from),
  end: at(...to),
  allDay: false,
  location: null,
  ownerId,
  memberIds: [ownerId],
  guests: [],
  origin: "team",
  editable: true,
  busyOnly: false,
  ...extra,
})
const people: ColleaguesDayPerson[] = [
  { id: "me1", name: "Ana Souza", email: "ana@acme.test", image: null, me: true },
  { id: "u2", name: "Bruno Lima", email: "bruno@acme.test", image: null, me: false },
]
// Ana busy 08:00–12:00, Bruno 13:00–18:00 (busy-only): the only common window is 12:00–13:00.
const events = [event("a", "me1", [8, 0], [12, 0]), event("b", "u2", [13, 0], [18, 0], { busyOnly: true, editable: false })]

const renderView = (over: Partial<React.ComponentProps<typeof ColleaguesDayView>> = {}) => {
  const props = { date: day, people, events, onOpen: jest.fn(), onCreate: jest.fn(), onHidePerson: jest.fn(), ...over }
  render(<ColleaguesDayView {...props} />)
  return props
}

describe("ColleaguesDayView", () => {
  it("renders one column per person, me first", () => {
    renderView()
    expect(screen.getAllByRole("group").map((g) => g.getAttribute("aria-label"))).toEqual(["My agenda", "Bruno Lima's agenda"])
    expect(within(screen.getByRole("group", { name: "My agenda" })).getByRole("button", { name: /Meeting a/ })).toBeInTheDocument()
    // Busy-only blocks show the "Busy" title, never the real one.
    const bruno = screen.getByRole("group", { name: "Bruno Lima's agenda" })
    expect(within(bruno).getByRole("button", { name: /^Busy,/ })).toBeInTheDocument()
    expect(screen.queryByText("Meeting b")).not.toBeInTheDocument()
  })

  it("renders the shared free slot and opens a new event there with the others as members", async () => {
    const props = renderView()
    const bands = screen.getAllByRole("button", { name: /^Free for everyone/ })
    expect(bands).toHaveLength(1)
    await userEvent.click(bands[0]!)
    expect(props.onCreate).toHaveBeenCalledWith(new Date(at(12)), new Date(at(13)), ["u2"])
  })

  it("says so when no time is free for everyone", () => {
    renderView({ events: [...events, event("c", "u2", [12, 0], [13, 0])] })
    expect(screen.queryByRole("button", { name: /^Free for everyone/ })).not.toBeInTheDocument()
    expect(screen.getByText(/No time free for everyone/)).toBeInTheDocument()
  })

  it("opens an event and hides a person", async () => {
    const props = renderView()
    await userEvent.click(screen.getByRole("button", { name: /Meeting a/ }))
    expect(props.onOpen).toHaveBeenCalledWith(events[0])
    await userEvent.click(screen.getByRole("button", { name: "Hide Bruno Lima" }))
    expect(props.onHidePerson).toHaveBeenCalledWith("u2")
  })

  it("puts an event in every member's column, so invitees are busy too", () => {
    const shared = event("s", "me1", [12, 0], [13, 0], { memberIds: ["me1", "u2"] })
    renderView({ events: [...events, shared] })
    expect(within(screen.getByRole("group", { name: "Bruno Lima's agenda" })).getByRole("button", { name: /Meeting s/ })).toBeInTheDocument()
    expect(within(screen.getByRole("group", { name: "My agenda" })).getByRole("button", { name: /Meeting s/ })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^Free for everyone/ })).not.toBeInTheDocument()
  })

  it("an event whose owner and members have no column goes in my column", () => {
    const other = event("x", "u9", [15, 0], [16, 0], { memberIds: ["u9"] })
    renderView({ events: [other] })
    expect(within(screen.getByRole("group", { name: "My agenda" })).getByRole("button", { name: /Meeting x/ })).toBeInTheDocument()
  })

  it("refreshes now every minute: windows that started drop off", () => {
    jest.useFakeTimers()
    try {
      jest.setSystemTime(new Date(2099, 2, 10, 17, 0))
      renderView({ events: [] })
      expect(screen.getByRole("button", { name: /^Free for everyone/ })).toBeInTheDocument()
      act(() => {
        jest.setSystemTime(new Date(2099, 2, 10, 17, 40))
        jest.advanceTimersByTime(60_000)
      })
      // 17:45–18:00 is shorter than 30 minutes: no window left.
      expect(screen.queryByRole("button", { name: /^Free for everyone/ })).not.toBeInTheDocument()
    } finally {
      jest.useRealTimers()
    }
  })

  it("marks agent and booking-page blocks with an accessible badge", () => {
    renderView({
      events: [event("a", "me1", [8, 0], [9, 0], { origin: "agent" }), event("b", "u2", [10, 0], [11, 0], { origin: "booking_page" }), event("c", "u2", [12, 0], [13, 0])],
    })
    expect(screen.getByRole("img", { name: "Agent" })).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Link" })).toBeInTheDocument()
    expect(screen.getAllByTestId("origin-badge")).toHaveLength(2)
  })
})
