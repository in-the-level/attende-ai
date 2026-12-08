import { render, screen, within } from "@testing-library/react"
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
})
