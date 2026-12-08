import { utcToZonedTime, zonedTimeToUtc } from "./zone"

describe("zone", () => {
  const instants = ["2026-10-28T13:00:00.123Z", "2026-03-29T00:59:59.999Z", "2026-07-01T23:45:10.500Z"]
  it.each(["Europe/Lisbon", "America/New_York", "Asia/Kolkata", "UTC", "America/Sao_Paulo"])(
    "round-trips in %s, ms included",
    (zone) => {
      for (const iso of instants) {
        const d = new Date(iso)
        expect(zonedTimeToUtc(utcToZonedTime(d, zone), zone).getTime()).toBe(d.getTime())
      }
    }
  )

  it("exposes the zone's wall clock through local getters", () => {
    const z = utcToZonedTime(new Date("2026-10-28T10:00:00.250Z"), "Europe/Lisbon")
    expect([z.getHours(), z.getMinutes(), z.getMilliseconds()]).toEqual([10, 0, 250])
  })

  it("spring-forward: a skipped wall time uses the pre-change offset", () => {
    const wall = new Date(2026, 2, 8, 2, 30) // 02:30 does not exist in New York on 2026-03-08
    if (wall.getHours() !== 2) return // browser zone has its own gap here
    expect(zonedTimeToUtc(wall, "America/New_York").toISOString()).toBe("2026-03-08T07:30:00.000Z")
  })

  it("fall-back: an ambiguous wall time resolves to the first occurrence", () => {
    const wall = new Date(2026, 10, 1, 1, 30) // 01:30 happens twice in New York on 2026-11-01
    if (wall.getHours() !== 1) return
    expect(zonedTimeToUtc(wall, "America/New_York").toISOString()).toBe("2026-11-01T05:30:00.000Z")
  })
})
