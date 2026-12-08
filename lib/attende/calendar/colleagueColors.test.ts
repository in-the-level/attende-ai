import { COLLEAGUE_COLORS, colleagueColor } from "./colleagueColors"

describe("colleagueColor", () => {
  it("is deterministic for the same id", () => {
    expect(colleagueColor("user-1")).toBe(colleagueColor("user-1"))
  })
  it("always returns a palette color", () => {
    for (const id of ["a", "b", "user-42", ""]) expect(COLLEAGUE_COLORS).toContain(colleagueColor(id))
  })
})
