import type { AgendaEvent } from "./types"
import { layoutDay } from "./model"

const day = new Date(2026, 11, 9)
const at = (h: number, m = 0) => new Date(2026, 11, 9, h, m).toISOString()
const ev = (id: string, start: string, end: string): AgendaEvent => ({ id, title: id, start, end, allDay: false, location: null, ownerId: "u", memberIds: ["u"], guests: [], origin: "team", editable: true, busyOnly: false })

describe("layoutDay", () => {
  it("gives overlapping events their own columns, per cluster", () => {
    const rows = layoutDay([ev("a", at(10), at(11)), ev("b", at(10, 30), at(12)), ev("c", at(11), at(11, 30)), ev("d", at(13), at(14))], day)
    const of = (id: string) => rows.find((r) => r.event.id === id)!
    expect([of("a").col, of("b").col, of("c").col]).toEqual([0, 1, 0])
    expect([of("a").cols, of("b").cols, of("c").cols]).toEqual([2, 2, 2])
    expect([of("d").col, of("d").cols]).toEqual([0, 1])
  })

  it("three events at the same time take a third each", () => {
    const rows = layoutDay([ev("a", at(9), at(10)), ev("b", at(9), at(10)), ev("c", at(9), at(10))], day)
    expect(rows.map((r) => [r.col, r.cols])).toEqual([
      [0, 3],
      [1, 3],
      [2, 3],
    ])
  })
})
