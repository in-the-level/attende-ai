import { copyWindowsToWorkingDays, endChoices, hoursError, nextWindowAfter, normalizeSchedule, scheduleProblems, startChoices, withWindowStart } from "./workingHours"

describe("workingHours", () => {
  it("flags overlap, order, format and too many windows", () => {
    expect(
      scheduleProblems([
        { day: 1, windows: [{ start: "09:00", end: "12:00" }, { start: "11:00", end: "14:00" }] },
        { day: 2, windows: [{ start: "12:00", end: "09:00" }] },
        { day: 3, windows: [{ start: "9am", end: "10:00" }] },
        { day: 4, windows: Array.from({ length: 13 }, (_, i) => ({ start: `${String(i).padStart(2, "0")}:00`, end: `${String(i).padStart(2, "0")}:30` })) },
        { day: 5, windows: [{ start: "09:00", end: "12:00" }, { start: "12:00", end: "14:00" }] },
      ])
    ).toEqual({ 1: "overlap", 2: "order", 3: "format", 4: "tooMany" })
  })

  it("hoursError: no open day, then the first broken day Monday first", () => {
    expect(hoursError([])).toEqual({ key: "none" })
    expect(hoursError([{ day: 0, windows: [{ start: "10:00", end: "09:00" }] }, { day: 2, windows: [{ start: "10:00", end: "09:00" }] }])).toEqual({ key: "order", day: 2 })
    expect(hoursError([{ day: 1, windows: [{ start: "09:00", end: "17:00" }] }])).toBeNull()
  })

  it("normalizes days and clocks", () => {
    expect(normalizeSchedule([{ day: 3, windows: [{ start: "13:00", end: "24:00" }, { start: "9:00", end: "12:00" }] }, { day: 1, windows: [] }])).toEqual([
      { day: 3, windows: [{ start: "09:00", end: "12:00" }, { start: "13:00", end: "23:59" }] },
    ])
  })

  it("choices keep windows apart", () => {
    const windows = [{ start: "09:00", end: "12:00" }, { start: "13:00", end: "17:00" }]
    expect(startChoices(windows, 1)[0]).toBe("12:00")
    expect(endChoices(windows, 0).at(-1)).toBe("13:00")
    expect(withWindowStart([{ start: "09:00", end: "10:00" }], 0, "11:00")).toEqual([{ start: "11:00", end: "12:00" }])
  })

  it("next window and copy to open days", () => {
    expect(nextWindowAfter([])).toEqual({ start: "09:00", end: "17:00" })
    expect(nextWindowAfter([{ start: "09:00", end: "12:00" }])).toEqual({ start: "13:00", end: "14:00" })
    expect(copyWindowsToWorkingDays([{ day: 1, windows: [{ start: "08:00", end: "10:00" }] }, { day: 2, windows: [{ start: "09:00", end: "17:00" }] }], 1)).toEqual([
      { day: 1, windows: [{ start: "08:00", end: "10:00" }] },
      { day: 2, windows: [{ start: "08:00", end: "10:00" }] },
    ])
  })
})
