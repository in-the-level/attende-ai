jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))

import { rangeTitle } from "./CalendarToolbar"

// Weeks start on Monday: 2026-12-07 is a Monday.
const dec8 = new Date(2026, 11, 8)
const dec30 = new Date(2026, 11, 30)
const jan1 = new Date(2027, 0, 1)

describe("rangeTitle", () => {
  it("English: month first", () => {
    expect(rangeTitle("day", dec8, "english")).toBe("Tue, Dec 8")
    expect(rangeTitle("week", dec8, "english")).toBe("Dec 7 – 13")
    expect(rangeTitle("week", new Date(2026, 9, 1), "english")).toBe("Sep 28 – Oct 4")
    expect(rangeTitle("month", dec8, "english")).toBe("December 2026")
  })

  it("Portuguese and Spanish: day first", () => {
    expect(rangeTitle("week", dec8, "portuguese")).toMatch(/^7 – 13 dez/)
    expect(rangeTitle("day", dec8, "portuguese")).toMatch(/^Ter\p{L}*, 8 dez/u)
    expect(rangeTitle("week", dec8, "spanish")).toMatch(/^7 – 13 dic/)
  })

  it("adds the year when the week spans two years", () => {
    expect(rangeTitle("week", dec30, "english")).toBe("Dec 28, 2026 – Jan 3, 2027")
    expect(rangeTitle("week", jan1, "portuguese")).toMatch(/^28 dez.* 2026 – 3 jan.* 2027$/)
  })
})
