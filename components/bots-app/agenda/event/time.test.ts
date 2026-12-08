import { addEmails } from "./GuestEmailsField"
import { formatTime, QUARTER_HOURS, splitEmails, timeOptions } from "./time"

describe("event time helpers", () => {
  it("lists the day in 15-minute steps", () => {
    expect(QUARTER_HOURS).toHaveLength(96)
    expect(QUARTER_HOURS.slice(0, 3)).toEqual(["00:00", "00:15", "00:30"])
    expect(QUARTER_HOURS.at(-1)).toBe("23:45")
  })

  it("keeps an off-grid value, in order", () => {
    expect(timeOptions("10:15")).toHaveLength(96)
    const opts = timeOptions("10:07")
    expect(opts).toHaveLength(97)
    expect(opts.slice(40, 43)).toEqual(["10:00", "10:07", "10:15"])
  })

  it("shows 12-hour in English and 24-hour in Portuguese and Spanish", () => {
    expect(formatTime("00:00", "english")).toBe("12:00 AM")
    expect(formatTime("12:30", "english")).toBe("12:30 PM")
    expect(formatTime("21:45", "english")).toBe("9:45 PM")
    expect(formatTime("09:05", "portuguese")).toBe("09:05")
    expect(formatTime("21:45", "spanish")).toBe("21:45")
  })

  it("splits typed emails and skips duplicates", () => {
    expect(splitEmails(" a@x.io, b@x.io;c@x.io\n")).toEqual(["a@x.io", "b@x.io", "c@x.io"])
    expect(addEmails(["A@x.io"], "a@x.io b@x.io")).toEqual(["A@x.io", "b@x.io"])
  })
})
