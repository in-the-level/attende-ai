import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AgendaEvent } from "lib/attende/calendar/types"
import { CalendarWeekGrid, type CalendarWeekGridProps } from "./CalendarWeekGrid"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))

// Wednesday 2026-12-09, local time.
const date = new Date(2026, 11, 9, 12, 0)
const ev = (over: Partial<AgendaEvent>): AgendaEvent => ({
  id: "e1",
  title: "Standup",
  start: new Date(2026, 11, 9, 10, 0).toISOString(),
  end: new Date(2026, 11, 9, 11, 0).toISOString(),
  allDay: false,
  location: null,
  ownerId: "u1",
  memberIds: ["u1"],
  guests: [],
  origin: "team",
  cardId: "",
  editable: true,
  busyOnly: false,
  ...over,
})

const timed = ev({})
const allDay = ev({ id: "e2", title: "Offsite", allDay: true, start: "2026-12-10T00:00:00.000Z", end: null })

const setup = async (over: Partial<CalendarWeekGridProps> = {}) => {
  const props: CalendarWeekGridProps = {
    events: [timed, allDay],
    view: "week",
    date,
    onCreate: jest.fn(),
    onOpen: jest.fn(),
    onMove: jest.fn(),
    ...over,
  }
  const view = render(<CalendarWeekGrid {...props} />)
  // View/date sync runs in a microtask.
  await act(async () => {})
  return { props, ...view }
}

describe("CalendarWeekGrid (FullCalendar)", () => {
  it("renders a timed event in the time grid and an all-day event in the all-day row", async () => {
    const { container } = await setup()
    expect(container.querySelector(".fc-timeGridWeek-view")).not.toBeNull()
    const standup = screen.getByText("Standup").closest(".fc-event")
    const offsite = screen.getByText("Offsite").closest(".fc-event")
    expect(standup).toHaveClass("fc-timegrid-event", "cal-event")
    expect(offsite).toHaveClass("fc-daygrid-event", "cal-event")
    // The all-day event sits on Thursday 10 December, not a day off.
    expect(offsite!.closest("[data-date]")).toHaveAttribute("data-date", "2026-12-10")
    expect(screen.getByText("All day")).toBeInTheDocument()
  })

  it("titles busy-only events 'Busy' and never shows their title", async () => {
    await setup({ events: [ev({ title: "Secret plan", busyOnly: true })] })
    expect(screen.getByText("Busy")).toBeInTheDocument()
    expect(screen.queryByText("Secret plan")).toBeNull()
  })

  it("opens the original event on click", async () => {
    const { props } = await setup()
    await userEvent.click(screen.getByText("Standup"))
    expect(props.onOpen).toHaveBeenCalledWith(timed)
  })

  it("follows the view and date props through the calendar API", async () => {
    const { props, rerender, container } = await setup()
    rerender(<CalendarWeekGrid {...props} view="month" date={new Date(2027, 0, 15)} />)
    await act(async () => {})
    expect(container.querySelector(".fc-dayGridMonth-view")).not.toBeNull()
    expect(container.querySelector('[data-date="2027-01-15"]')).not.toBeNull()
    rerender(<CalendarWeekGrid {...props} view="day" date={new Date(2027, 0, 15)} />)
    await act(async () => {})
    expect(container.querySelector(".fc-timeGridDay-view")).not.toBeNull()
  })

  it("offers a '+' on month cells that creates an all-day event on that day", async () => {
    const { props } = await setup({ view: "month" })
    const cell = document.querySelector('.fc-daygrid-day[data-date="2026-12-16"]') as HTMLElement
    await userEvent.click(cell.querySelector('button[aria-label="New event"]')!)
    expect(props.onCreate).toHaveBeenCalledWith(new Date(2026, 11, 16), new Date(2026, 11, 17), true)
  })

  it("keeps the month '+' pointer events away from FullCalendar's day click", async () => {
    await setup({ view: "month" })
    const cell = document.querySelector('.fc-daygrid-day[data-date="2026-12-16"]') as HTMLElement
    const seen = jest.fn()
    for (const type of ["mousedown", "pointerdown", "touchstart", "dblclick"]) cell.addEventListener(type, seen)
    const plus = cell.querySelector('button[aria-label="New event"]')!
    for (const type of ["mousedown", "pointerdown", "touchstart", "dblclick"])
      plus.dispatchEvent(new Event(type, { bubbles: true }))
    expect(seen).not.toHaveBeenCalled()
  })

  it("shows an accessible origin badge on agent and booking-page chips only", async () => {
    const { container } = await setup({
      events: [
        ev({ id: "a1", title: "By agent", origin: "agent" }),
        ev({ id: "b1", title: "By link", origin: "booking_page", start: new Date(2026, 11, 9, 14, 0).toISOString(), end: new Date(2026, 11, 9, 15, 0).toISOString() }),
        ev({ id: "t1", title: "Plain", start: new Date(2026, 11, 9, 16, 0).toISOString(), end: new Date(2026, 11, 9, 17, 0).toISOString() }),
      ],
    })
    expect(container.querySelector('[aria-label="Agent"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="Link"]')).not.toBeNull()
    expect(screen.getAllByTestId("origin-badge")).toHaveLength(2)
  })
})
