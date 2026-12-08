import { commonFreeSlots, commonFreeWindows } from "./commonFreeSlots"

const day = new Date("2026-03-10T12:00:00Z")
const at = (h: number, m = 0) => new Date(Date.UTC(2026, 2, 10, h, m)).toISOString()
const busy = {
  a: [{ start: at(9), end: at(10) }],
  b: [{ start: at(10), end: at(11, 30) }],
}

describe("commonFreeSlots", () => {
  it("skips both people's busy blocks", () => {
    const slots = commonFreeSlots(busy, ["a", "b"], day, "UTC", 60, "09:00", "13:00", 5)
    expect(slots.map((s) => s.start.toISOString())).toEqual([at(11, 30), at(12, 30)].slice(0, 1))
    expect(slots[0]?.end.toISOString()).toBe(at(12, 30))
  })
  it("only counts listed people", () => {
    const slots = commonFreeSlots(busy, ["a"], day, "UTC", 60, "09:00", "12:00", 5)
    expect(slots.map((s) => s.start.toISOString())).toEqual([at(10), at(11)])
  })
  it("builds merged free windows", () => {
    const w = commonFreeWindows(busy, ["a", "b"], day, "UTC", 30, "09:00", "13:00")
    expect(w.map((s) => [s.start.toISOString(), s.end.toISOString()])).toEqual([[at(11, 30), at(13)]])
  })
})
