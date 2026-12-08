import { secondaryLabel, timeZoneCity, timeZoneShortLabel } from "./timeZoneLabels"

describe("time zone labels", () => {
  it("labels America/New_York", () => {
    const winter = new Date("2026-01-15T12:00:00Z")
    expect(timeZoneCity("America/New_York")).toBe("New York")
    expect(timeZoneShortLabel("America/New_York", winter)).toBe("New York (GMT-5)")
  })
  it("shows the secondary clock", () => {
    const slot = new Date(2026, 0, 15, 12, 0) // wall clock of the UTC view zone
    expect(secondaryLabel(slot, "UTC", "America/New_York", "en", "24h")).toBe("07:00")
    expect(secondaryLabel(new Date("x"), null, "UTC", "en", "24h")).toBe("")
  })
})
