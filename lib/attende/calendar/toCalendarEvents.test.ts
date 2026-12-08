import { colleagueColor } from "./colleagueColors"
import { calendarChipColors, mixHex, toCalendarEvents } from "./toCalendarEvents"
import type { AgendaEvent } from "./types"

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

const map = (events: AgendaEvent[]) => toCalendarEvents(events, { busyTitle: "Busy" })

describe("toCalendarEvents", () => {
  it("maps a timed event with the owner's colors and the original in extendedProps", () => {
    const original = ev({})
    const [out] = map([original])
    expect(out).toMatchObject({ id: "e1", title: "Standup", allDay: false, editable: true })
    expect(out!.start).toEqual(new Date(2026, 11, 9, 10, 0))
    expect(out!.end).toEqual(new Date(2026, 11, 9, 11, 0))
    expect(out).toMatchObject(calendarChipColors(colleagueColor("u1")))
    expect(out!.extendedProps).toEqual({ event: original })
    expect(out!.classNames).toEqual(["cal-event"])
  })

  it("gives a timed event with no end at least 30 minutes", () => {
    const [out] = map([ev({ end: null })])
    expect(out!.end).toEqual(new Date(2026, 11, 9, 10, 30))
  })

  it("places a one-day all-day event (UTC midnight) on its calendar date, end exclusive", () => {
    const [out] = map([ev({ allDay: true, start: "2026-12-09T00:00:00.000Z", end: null })])
    expect(out!.allDay).toBe(true)
    expect(out!.start).toEqual(new Date(2026, 11, 9))
    expect(out!.end).toEqual(new Date(2026, 11, 10))
  })

  it("keeps a multi-day all-day event across its days, end exclusive", () => {
    // 9 to 11 December inclusive: end stored as the midnight after the last day.
    const [midnightEnd] = map([
      ev({ allDay: true, start: "2026-12-09T00:00:00.000Z", end: "2026-12-12T00:00:00.000Z" }),
    ])
    expect(midnightEnd!.start).toEqual(new Date(2026, 11, 9))
    expect(midnightEnd!.end).toEqual(new Date(2026, 11, 12))
    // An end inside the last day still includes that day.
    const [inDayEnd] = map([
      ev({ allDay: true, start: "2026-12-09T00:00:00.000Z", end: new Date(2026, 11, 11, 15, 0).toISOString() }),
    ])
    expect(inDayEnd!.end).toEqual(new Date(2026, 11, 12))
  })

  it("lets all-day events move but not stretch (the server keeps them to one day)", () => {
    const [allDay, timed] = map([ev({ allDay: true, start: "2026-12-09T00:00:00.000Z", end: null }), ev({ id: "t" })])
    expect(allDay!.durationEditable).toBe(false)
    expect(allDay!.editable).toBe(true)
    expect(timed!.durationEditable).toBeUndefined()
  })

  it("never makes an all-day event shorter than one day", () => {
    const [out] = map([ev({ allDay: true, start: "2026-12-09T00:00:00.000Z", end: "2026-12-09T00:00:00.000Z" })])
    expect(out!.end).toEqual(new Date(2026, 11, 10))
  })

  it("titles busy-only events 'Busy', mutes them and locks them", () => {
    const [out] = map([ev({ title: "Secret plan", busyOnly: true, editable: true })])
    expect(out!.title).toBe("Busy")
    expect(out!.editable).toBe(false)
    expect(out!.classNames).toContain("cal-event--busy")
    expect(out!.backgroundColor).toBe("#F6F6FA")
    expect(out!.borderColor).toBe(mixHex(colleagueColor("u1"), "#FFFFFF", 0.45))
  })

  it("locks events that are not editable", () => {
    const [out] = map([ev({ editable: false })])
    expect(out!.editable).toBe(false)
    expect(out!.classNames).toContain("cal-event--readonly")
  })

  it("uses a custom color function when given", () => {
    const [out] = toCalendarEvents([ev({})], { busyTitle: "Busy", colorOf: () => "#000000" })
    expect(out!.backgroundColor).toBe(mixHex("#000000", "#FFFFFF", 0.86))
  })
})
