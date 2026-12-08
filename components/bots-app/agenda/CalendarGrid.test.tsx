import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AgendaEvent } from "lib/attende/calendar/types"
import { CalendarGrid } from "./CalendarGrid"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))

// Wednesday 2026-12-09, local time.
const anchor = new Date(2026, 11, 9, 12, 0)
const iso = (h: number, m = 0, day = 9) => new Date(2026, 11, day, h, m).toISOString()
const ev = (over: Partial<AgendaEvent>): AgendaEvent => ({
  id: "e1",
  title: "Standup",
  start: iso(10),
  end: iso(11),
  allDay: false,
  location: null,
  ownerId: "u1",
  guests: [],
  origin: "team",
  cardId: "",
  editable: true,
  busyOnly: false,
  ...over,
})

const setup = (events: AgendaEvent[], view: "week" | "month" | "day" = "week") => {
  const onEventClick = jest.fn()
  const onSlotClick = jest.fn()
  render(<CalendarGrid events={events} view={view} anchor={anchor} onEventClick={onEventClick} onSlotClick={onSlotClick} />)
  return { onEventClick, onSlotClick }
}

describe("CalendarGrid", () => {
  it("renders all-day strip", () => {
    setup([ev({ id: "a", title: "Company offsite", allDay: true, end: null, start: iso(0) }), ev({ id: "b", title: "Standup" })])
    const strip = screen.getByRole("region", { name: "All day" })
    expect(within(strip).getByText("Company offsite")).toBeInTheDocument()
    // Never a timed block.
    expect(screen.getAllByText("Company offsite")).toHaveLength(1)
    expect(within(strip).queryByText("Standup")).not.toBeInTheDocument()
  })

  it("busy event is not clickable", async () => {
    const { onEventClick } = setup([ev({ id: "x", busyOnly: true, title: "", editable: false, cardId: undefined })])
    const busy = screen.getByText("Busy")
    expect(busy.closest("button")).toBeNull()
    await userEvent.click(busy)
    expect(onEventClick).not.toHaveBeenCalled()
  })

  it("opens a regular event, with a badge for link and agent origins", async () => {
    const { onEventClick } = setup([ev({ origin: "booking_page" }), ev({ id: "e2", title: "Call", start: iso(14), end: iso(15), origin: "agent" })])
    expect(screen.getByText("Link")).toBeInTheDocument()
    expect(screen.getByText("Agent")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Standup/ }))
    expect(onEventClick).toHaveBeenCalledWith(expect.objectContaining({ id: "e1" }))
  })

  it("clicking an empty slot reports its start", async () => {
    const { onSlotClick } = setup([])
    await userEvent.click(screen.getByRole("button", { name: "Create event on Wed, Dec 9 09:00" }))
    expect(onSlotClick).toHaveBeenCalledTimes(1)
    const d = onSlotClick.mock.calls[0][0] as Date
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 9, 9])
  })

  it("day list shows the day's events in order", () => {
    setup([ev({ id: "b", title: "Late", start: iso(16), end: iso(17) }), ev({ id: "a", title: "Early", start: iso(8), end: iso(9) }), ev({ id: "c", title: "Other day", start: iso(8, 0, 10) })], "day")
    const items = screen.getAllByRole("listitem").map((i) => i.textContent ?? "")
    expect(items[0]).toContain("Early")
    expect(items[1]).toContain("Late")
    expect(screen.queryByText("Other day")).not.toBeInTheDocument()
  })

  it("month view lists events per day", () => {
    setup([ev({})], "month")
    expect(screen.getByText("Standup")).toBeInTheDocument()
  })
})
