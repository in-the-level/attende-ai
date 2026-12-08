import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AgendaEvent } from "lib/attende/calendar/types"
import { EventDialog } from "./EventDialog"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))

const event = (over: Partial<AgendaEvent> = {}): AgendaEvent => ({
  id: "e1",
  title: "Review",
  start: new Date(2026, 11, 9, 10).toISOString(),
  end: new Date(2026, 11, 9, 11).toISOString(),
  allDay: false,
  location: null,
  ownerId: "u1",
  memberIds: ["u1"],
  guests: [],
  origin: "team",
  cardId: "",
  editable: true,
  busyOnly: false,
  ...over,
})

const setup = (props: Partial<React.ComponentProps<typeof EventDialog>> = {}) => {
  const onSave = jest.fn().mockResolvedValue(null)
  const onCancelEvent = jest.fn().mockResolvedValue(null)
  render(<EventDialog open onOpenChange={jest.fn()} event={null} initialStart={new Date(2026, 11, 9, 9)} members={[]} onSave={onSave} onCancelEvent={onCancelEvent} {...props} />)
  return { onSave, onCancelEvent }
}

describe("EventDialog", () => {
  it("EventDialog requires https for own link", async () => {
    const { onSave } = setup()
    await userEvent.type(screen.getByLabelText("Title"), "Demo")
    await userEvent.selectOptions(screen.getByLabelText("Location"), "link")
    await userEvent.type(screen.getByLabelText("Meeting link"), "http://meet.example.com/x")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(screen.getByText("The link must start with https://")).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()

    await userEvent.clear(screen.getByLabelText("Meeting link"))
    await userEvent.type(screen.getByLabelText("Meeting link"), "https://meet.example.com/x")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: "Demo", location: { kind: "link", url: "https://meet.example.com/x" } }), undefined)
  })

  it("non-editable event hides edit and cancel", () => {
    setup({ event: event({ editable: false }) })
    expect(screen.getByText("Review")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Cancel event" })).not.toBeInTheDocument()
  })

  it("editable event offers edit and cancel", async () => {
    const { onCancelEvent } = setup({ event: event() })
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Cancel event" }))
    await userEvent.click(screen.getByRole("button", { name: "Yes, cancel event" }))
    expect(onCancelEvent).toHaveBeenCalledWith("e1")
  })

  it("does not offer video when editing an event without a video room", async () => {
    setup({ event: event() })
    await userEvent.click(screen.getByRole("button", { name: "Edit" }))
    expect(screen.queryByRole("option", { name: "Video call" })).not.toBeInTheDocument()
  })

  it("offers video when creating", () => {
    setup()
    expect(screen.getByRole("option", { name: "Video call" })).toBeInTheDocument()
  })

  it("creates an all-day event without an end", async () => {
    const { onSave } = setup()
    await userEvent.type(screen.getByLabelText("Title"), "Holiday")
    await userEvent.click(screen.getByLabelText("All day"))
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    const input = onSave.mock.calls[0][0]
    expect(input).toMatchObject({ title: "Holiday", allDay: true })
    expect(input.end).toBeUndefined()
  })

  it("preselects the members it is opened with", async () => {
    const members = [
      { id: "u2", name: "Bruno Lima", email: "bruno@acme.test", image: null },
      { id: "u3", name: "Carla Dias", email: "carla@acme.test", image: null },
    ]
    const { onSave } = setup({ members, initialMemberIds: ["u2"] })
    expect(screen.getByLabelText("Bruno Lima")).toBeChecked()
    expect(screen.getByLabelText("Carla Dias")).not.toBeChecked()
    await userEvent.type(screen.getByLabelText("Title"), "Sync")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave.mock.calls[0][0]).toMatchObject({ memberIds: ["u2"] })
  })

  it("editing the title of an overnight event keeps its end", async () => {
    const start = new Date(2026, 11, 9, 22).toISOString()
    const end = new Date(2026, 11, 10, 2).toISOString()
    const { onSave } = setup({ event: event({ start, end }) })
    await userEvent.click(screen.getByRole("button", { name: "Edit" }))
    await userEvent.clear(screen.getByLabelText("Title"))
    await userEvent.type(screen.getByLabelText("Title"), "Night shift")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: "Night shift", start, end }), "e1")
  })

  it("editing keeps the stored description unless the user types a new one", async () => {
    const { onSave } = setup({ event: event({}) })
    await userEvent.click(screen.getByRole("button", { name: "Edit" }))
    expect(screen.getByText("Leave blank to keep the current description.")).toBeInTheDocument()
    expect(screen.getByLabelText("Description")).toHaveAccessibleDescription("Leave blank to keep the current description.")
    await userEvent.type(screen.getByLabelText("Description"), "x")
    await userEvent.clear(screen.getByLabelText("Description"))
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave.mock.calls[0][0]).not.toHaveProperty("description")
  })

  it("editing sends the description the user typed", async () => {
    const { onSave } = setup({ event: event({}) })
    await userEvent.click(screen.getByRole("button", { name: "Edit" }))
    await userEvent.type(screen.getByLabelText("Description"), "New agenda")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ description: "New agenda" }), "e1")
  })

  it("creating shows no keep-description hint", () => {
    setup({ event: null })
    expect(screen.queryByText("Leave blank to keep the current description.")).not.toBeInTheDocument()
  })
})
