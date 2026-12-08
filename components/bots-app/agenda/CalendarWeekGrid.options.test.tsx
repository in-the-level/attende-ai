import { act, render } from "@testing-library/react"
import type { AgendaEvent } from "lib/attende/calendar/types"
import { BUSINESS_HOURS, CalendarWeekGrid, type CalendarWeekGridProps } from "./CalendarWeekGrid"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "portuguese" }) }))

// Capture the options handed to FullCalendar and drive its callbacks directly (drag and resize).
const captured: { props: Record<string, any> | null } = { props: null }
jest.mock("@fullcalendar/react", () => {
  const { forwardRef } = jest.requireActual("react")
  return {
    __esModule: true,
    default: forwardRef((props: Record<string, unknown>, _ref: unknown) => {
      captured.props = props
      return null
    }),
  }
})

const ev = (over: Partial<AgendaEvent> = {}): AgendaEvent => ({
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

const setup = (over: Partial<CalendarWeekGridProps> = {}) => {
  const props: CalendarWeekGridProps = {
    events: [ev()],
    view: "week",
    date: new Date(2026, 11, 9),
    onCreate: jest.fn(),
    onOpen: jest.fn(),
    onMove: jest.fn().mockResolvedValue(true),
    ...over,
  }
  render(<CalendarWeekGrid {...props} />)
  return { props, fc: captured.props! }
}

const moveInfo = (
  source: AgendaEvent,
  start: Date,
  end: Date | null,
  allDay = false,
  oldEvent: { start: Date; end: Date; allDay: boolean } = {
    start: new Date(2026, 11, 9, 10, 0),
    end: new Date(2026, 11, 9, 11, 0),
    allDay: false,
  }
) => ({
  event: { start, end, allDay, extendedProps: { event: source } },
  oldEvent,
  revert: jest.fn(),
})

describe("CalendarWeekGrid options", () => {
  it("configures the views, working hours, now indicator, '+N more' and the locale", () => {
    const { fc } = setup()
    expect(fc.initialView).toBe("timeGridWeek")
    expect(fc.views).toEqual({
      timeGridWeek: { dayMaxEvents: 2 },
      timeGridDay: { dayMaxEvents: 2 },
      dayGridMonth: { dayMaxEvents: 5 },
    })
    expect(fc.businessHours).toBe(BUSINESS_HOURS)
    expect(BUSINESS_HOURS).toEqual({ daysOfWeek: [1, 2, 3, 4, 5], startTime: "08:00", endTime: "18:00" })
    expect(fc.nowIndicator).toBe(true)
    expect(fc.firstDay).toBe(1)
    expect(fc.selectable).toBe(true)
    expect(fc.locale.code).toBe("pt-br")
    expect(fc.moreLinkContent({ num: 3 })).toBe("+3 mais")
    expect(fc.events).toHaveLength(1)
    expect(fc.events[0].extendedProps.event.id).toBe("e1")
  })

  it("turns a drag on the time grid into onCreate", () => {
    const { props, fc } = setup()
    const start = new Date(2026, 11, 9, 14, 0)
    const end = new Date(2026, 11, 9, 15, 0)
    fc.select({ start, end, allDay: false, view: { calendar: { unselect: jest.fn() } } })
    expect(props.onCreate).toHaveBeenCalledWith(start, end, false)
    expect(fc.selectAllow({ start, end: new Date(2026, 11, 10, 1, 0), allDay: false })).toBe(false)
    expect(fc.selectAllow({ start: new Date(2026, 11, 9), end: new Date(2026, 11, 12), allDay: true })).toBe(true)
  })

  it("passes a drop to onMove rounded to 15 minutes and keeps it on success", async () => {
    const source = ev()
    const { props, fc } = setup({ events: [source] })
    const info = moveInfo(source, new Date(2026, 11, 10, 9, 7), new Date(2026, 11, 10, 10, 8))
    await act(async () => fc.eventDrop(info))
    expect(props.onMove).toHaveBeenCalledWith(
      source,
      new Date(2026, 11, 10, 9, 0),
      new Date(2026, 11, 10, 10, 15),
      false
    )
    expect(info.revert).not.toHaveBeenCalled()
  })

  it("reverts a resize when onMove resolves false or rejects", async () => {
    const source = ev()
    const onMove = jest.fn().mockResolvedValueOnce(false).mockRejectedValueOnce(new Error("boom"))
    const { fc } = setup({ events: [source], onMove })
    const a = moveInfo(source, new Date(2026, 11, 9, 10, 0), new Date(2026, 11, 9, 12, 0))
    await act(async () => fc.eventResize(a))
    expect(a.revert).toHaveBeenCalled()
    const b = moveInfo(source, new Date(2026, 11, 9, 10, 0), new Date(2026, 11, 9, 12, 0))
    await act(async () => fc.eventResize(b))
    expect(b.revert).toHaveBeenCalled()
  })

  it("moves into the all-day row with the day only (end ignored)", async () => {
    const source = ev()
    const { props, fc } = setup({ events: [source] })
    const info = moveInfo(source, new Date(2026, 11, 11), new Date(2026, 11, 12), true)
    await act(async () => fc.eventDrop(info))
    expect(props.onMove).toHaveBeenCalledWith(source, new Date(2026, 11, 11), null, true)
    expect(info.revert).not.toHaveBeenCalled()
  })

  it("reverts an all-day move that fails", async () => {
    const source = ev({ allDay: true, start: "2026-12-09T00:00:00.000Z", end: null })
    const { fc } = setup({ events: [source], onMove: jest.fn().mockResolvedValue(false) })
    const info = moveInfo(source, new Date(2026, 11, 11), null, true)
    await act(async () => fc.eventDrop(info))
    expect(info.revert).toHaveBeenCalled()
  })

  it("gives an all-day event dropped into the time grid one hour, not its old day-long span", async () => {
    const source = ev({ allDay: true, start: "2026-12-09T00:00:00.000Z", end: null })
    const { props, fc } = setup({ events: [source] })
    const info = moveInfo(source, new Date(2026, 11, 10, 14, 0), null, false, {
      start: new Date(2026, 11, 9),
      end: new Date(2026, 11, 10),
      allDay: true,
    })
    await act(async () => fc.eventDrop(info))
    expect(props.onMove).toHaveBeenCalledWith(
      source,
      new Date(2026, 11, 10, 14, 0),
      new Date(2026, 11, 10, 15, 0),
      false
    )
  })

  it("keeps the old length of a timed event when FullCalendar gives no end", async () => {
    const source = ev()
    const { props, fc } = setup({ events: [source] })
    const info = moveInfo(source, new Date(2026, 11, 10, 9, 0), null, false, {
      start: new Date(2026, 11, 9, 10, 0),
      end: new Date(2026, 11, 9, 11, 30),
      allDay: false,
    })
    await act(async () => fc.eventDrop(info))
    expect(props.onMove).toHaveBeenCalledWith(
      source,
      new Date(2026, 11, 10, 9, 0),
      new Date(2026, 11, 10, 10, 30),
      false
    )
  })

  it("never moves an event that is not editable", async () => {
    const source = ev({ editable: false })
    const { props, fc } = setup({ events: [source] })
    const info = moveInfo(source, new Date(2026, 11, 10, 9, 0), new Date(2026, 11, 10, 10, 0))
    await act(async () => fc.eventDrop(info))
    expect(props.onMove).not.toHaveBeenCalled()
    expect(info.revert).toHaveBeenCalled()
  })

  it("opens the original event on click", () => {
    const source = ev()
    const { props, fc } = setup({ events: [source] })
    fc.eventClick({ event: { extendedProps: { event: source } } })
    expect(props.onOpen).toHaveBeenCalledWith(source)
  })
})
