import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { showToast } from "app/utils/showToast"
import type { PeopleSelection } from "lib/attende/calendar/peopleStore"
import type { CalendarMember } from "lib/attende/calendar/types"
import { searchMembers } from "./AddPeoplePopover"
import { PeopleTab } from "./PeopleTab"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))
jest.mock("app/utils/showToast", () => ({ showToast: jest.fn() }))

const member = (id: string, name: string, email = `${id}@acme.test`): CalendarMember => ({ id, name, email, image: null })
const me = member("me1", "Ana Souza")
const many = Array.from({ length: 25 }, (_, i) => member(`p${i}`, `Person ${String(i).padStart(2, "0")}`))
const members = [me, member("u2", "Bruno Lima", "bruno@acme.test"), member("u3", "Clara Mendes", "clara@other.test"), ...many]

let last: PeopleSelection
function Harness({ initial = { pinned: [], shown: [] } }: { initial?: PeopleSelection }) {
  const [selection, setSelection] = useState(initial)
  last = selection
  return (
    <PeopleTab
      me={me}
      members={members}
      selection={selection}
      onChange={(next) => {
        last = next
        setSelection(next)
      }}
    />
  )
}

beforeEach(() => jest.clearAllMocks())

describe("PeopleTab", () => {
  it("lists me first, always shown, and an empty hint", () => {
    render(<Harness />)
    const me = screen.getByRole("checkbox", { name: "Show Me on the calendar" })
    expect(me).toHaveAttribute("aria-checked", "true")
    expect(me).toHaveAttribute("aria-disabled", "true")
    expect(screen.getByText("Add colleagues to see their events next to yours.")).toBeInTheDocument()
  })

  it("shows a Me row without a session id", () => {
    render(<PeopleTab me={{ id: null, name: "", email: "ana@acme.test", image: null }} members={members} selection={{ pinned: [], shown: [] }} onChange={jest.fn()} />)
    expect(screen.getByRole("checkbox", { name: "Show Me on the calendar" })).toHaveAttribute("aria-checked", "true")
  })

  it("search by name or email, then picking pins and shows the person", async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole("button", { name: "Add people" }))
    const search = await screen.findByRole("searchbox", { name: "Search by name or email" })
    // Me is never offered.
    expect(screen.queryByRole("option", { name: /Ana Souza/ })).not.toBeInTheDocument()
    await userEvent.type(search, "other.test")
    const list = screen.getByRole("listbox")
    expect(within(list).getAllByRole("option")).toHaveLength(1)
    await userEvent.clear(search)
    await userEvent.type(search, "bruno")
    await userEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /Bruno Lima/ }))
    expect(last).toEqual({ pinned: ["u2"], shown: ["u2"] })
    expect(screen.getByRole("option", { name: /Bruno Lima/ })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("checkbox", { name: "Show Bruno Lima on the calendar" })).toHaveAttribute("aria-checked", "true")
  })

  it("toggles a pinned person and removes them", async () => {
    render(<Harness initial={{ pinned: ["u2"], shown: ["u2"] }} />)
    const box = screen.getByRole("checkbox", { name: "Show Bruno Lima on the calendar" })
    await userEvent.click(box)
    expect(last).toEqual({ pinned: ["u2"], shown: [] })
    await userEvent.click(box)
    expect(last).toEqual({ pinned: ["u2"], shown: ["u2"] })
    await userEvent.click(screen.getByRole("button", { name: "Remove Bruno Lima" }))
    expect(last).toEqual({ pinned: [], shown: [] })
    expect(screen.queryByRole("checkbox", { name: "Show Bruno Lima on the calendar" })).not.toBeInTheDocument()
  })

  it("caps the shown people at 20 with a message", async () => {
    const twenty = many.slice(0, 20).map((m) => m.id)
    render(<Harness initial={{ pinned: [...twenty, "u2"], shown: twenty }} />)
    expect(screen.getByRole("status")).toHaveTextContent("You can show up to 20 people at once.")
    await userEvent.click(screen.getByRole("checkbox", { name: "Show Bruno Lima on the calendar" }))
    expect(last.shown).toHaveLength(20)
    expect(last.shown).not.toContain("u2")
    expect(showToast).toHaveBeenCalledWith("info", expect.stringContaining("up to 20 people"))

    // Picking someone new still pins them, but does not show them.
    await userEvent.click(screen.getByRole("button", { name: "Add people" }))
    await userEvent.type(await screen.findByRole("searchbox"), "clara")
    await userEvent.click(screen.getByRole("option", { name: /Clara Mendes/ }))
    expect(last.pinned).toContain("u3")
    expect(last.shown).not.toContain("u3")
    expect(showToast).toHaveBeenCalledTimes(2)
  })

  it("does not pin past 50", async () => {
    const fifty = Array.from({ length: 50 }, (_, i) => `x${i}`)
    render(<Harness initial={{ pinned: fifty, shown: [] }} />)
    await userEvent.click(screen.getByRole("button", { name: "Add people" }))
    await userEvent.type(await screen.findByRole("searchbox"), "bruno")
    await userEvent.click(screen.getByRole("option", { name: /Bruno Lima/ }))
    expect(last.pinned).toEqual(fifty)
    expect(showToast).toHaveBeenCalledWith("info", expect.stringContaining("up to 50 people"))
  })
})

describe("searchMembers", () => {
  it("matches name or email, ignoring case and accents, sorted by name", () => {
    const list = [member("a", "Zé Álvaro", "ze@x.test"), member("b", "Ana", "ana@y.test"), member("c", "", "solo@x.test")]
    expect(searchMembers(list, "alvaro").map((m) => m.id)).toEqual(["a"])
    expect(searchMembers(list, "X.TEST").map((m) => m.id)).toEqual(["c", "a"])
    expect(searchMembers(list, "  ").map((m) => m.id)).toEqual(["b", "c", "a"])
  })
})
