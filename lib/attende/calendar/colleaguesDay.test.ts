import { dayHourRange, layoutDayColumn } from "./colleaguesDay"

describe("layoutDayColumn", () => {
  it("places a lone block at its time, full width", () => {
    const [block] = layoutDayColumn([{ id: "a", startMin: 9 * 60, endMin: 10 * 60 }], { fromMin: 8 * 60, pxPerHour: 56 })
    expect(block).toEqual({ id: "a", top: 56, height: 56, left: 0, width: 100 })
  })

  it("splits overlapping blocks side by side and keeps the input order", () => {
    const out = layoutDayColumn(
      [
        { id: "late", startMin: 9 * 60 + 30, endMin: 11 * 60 },
        { id: "early", startMin: 9 * 60, endMin: 10 * 60 },
      ],
      { fromMin: 8 * 60, pxPerHour: 60 }
    )
    expect(out.map((b) => [b.id, b.left, b.width])).toEqual([
      ["late", 50, 50],
      ["early", 0, 50],
    ])
  })
})

describe("dayHourRange", () => {
  it("keeps the default hours and widens to fit blocks", () => {
    expect(dayHourRange([], 8, 18)).toEqual({ fromHour: 8, toHour: 18 })
    expect(dayHourRange([{ startMin: 7 * 60 + 30, endMin: 19 * 60 + 10 }], 8, 18)).toEqual({ fromHour: 7, toHour: 20 })
  })
})
