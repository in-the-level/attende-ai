import { loadPeople, savePeople, pinPerson, showPerson, unpinPerson, peopleStorageKey, MAX_PINNED, MAX_SHOWN } from "./peopleStore"

const ids = (n: number) => Array.from({ length: n }, (_, i) => `u${i}`)

describe("peopleStore", () => {
  beforeEach(() => window.localStorage.clear())

  it("round-trips per user key", () => {
    savePeople("me", { pinned: ["a", "b"], shown: ["a"] })
    expect(window.localStorage.getItem("attende.agenda.people.me")).toBeTruthy()
    expect(peopleStorageKey("me")).toBe("attende.agenda.people.me")
    expect(loadPeople("me")).toEqual({ pinned: ["a", "b"], shown: ["a"] })
    expect(loadPeople("other")).toEqual({ pinned: [], shown: [] })
  })
  it("enforces caps on save and load", () => {
    const saved = savePeople("me", { pinned: ids(80), shown: ids(30) })
    expect(saved.pinned).toHaveLength(MAX_PINNED)
    expect(saved.shown).toHaveLength(MAX_SHOWN)
    window.localStorage.setItem(peopleStorageKey("x"), JSON.stringify({ pinned: ids(60), shown: ids(25) }))
    expect(loadPeople("x").pinned).toHaveLength(50)
    expect(loadPeople("x").shown).toHaveLength(20)
  })
  it("keeps only pinned ids in shown, on save and load", () => {
    expect(savePeople("me", { pinned: ["a", "b"], shown: ["x", "b", "y"] })).toEqual({ pinned: ["a", "b"], shown: ["b"] })
    window.localStorage.setItem(peopleStorageKey("z"), JSON.stringify({ pinned: ["a"], shown: ["q", "a"] }))
    expect(loadPeople("z").shown).toEqual(["a"])
    expect(showPerson({ pinned: ["a"], shown: [] }, "nope").shown).toEqual([])
  })
  it("refuses adds beyond the caps and unpin also hides", () => {
    expect(pinPerson({ pinned: ids(50), shown: [] }, "new").pinned).toHaveLength(50)
    expect(showPerson({ pinned: [...ids(20), "new"], shown: ids(20) }, "new").shown).toHaveLength(20)
    expect(unpinPerson({ pinned: ["a"], shown: ["a"] }, "a")).toEqual({ pinned: [], shown: [] })
  })
  it("survives bad JSON", () => {
    window.localStorage.setItem(peopleStorageKey("me"), "{nope")
    expect(loadPeople("me")).toEqual({ pinned: [], shown: [] })
  })
})
