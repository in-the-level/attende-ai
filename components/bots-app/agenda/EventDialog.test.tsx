import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AgendaEvent } from "lib/attende/calendar/types"
import { EventDialog } from "./EventDialog"

// The all-day switch (radix) measures itself; jsdom has no ResizeObserver.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub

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
    expect(screen.getByRole("button", { name: "Remove Bruno Lima" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Remove Carla Dias" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Add people" }))
    expect(screen.getByRole("option", { name: /Bruno Lima/ })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("option", { name: /Carla Dias/ })).toHaveAttribute("aria-selected", "false")
    await userEvent.keyboard("{Escape}")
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

  it("cancel event asks in an alert dialog and can be kept", async () => {
    const { onCancelEvent } = setup({ event: event() })
    await userEvent.click(screen.getByRole("button", { name: "Cancel event" }))
    const alert = screen.getByRole("alertdialog")
    expect(within(alert).getByText("Cancel this event for everyone invited?")).toBeInTheDocument()
    await userEvent.click(within(alert).getByRole("button", { name: "Keep event" }))
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    expect(onCancelEvent).not.toHaveBeenCalled()
  })

  it("a failed cancel closes the confirmation and shows the error", async () => {
    const onCancelEvent = jest.fn().mockResolvedValue("agendaCancelError")
    setup({ event: event(), onCancelEvent })
    await userEvent.click(screen.getByRole("button", { name: "Cancel event" }))
    await userEvent.click(screen.getByRole("button", { name: "Yes, cancel event" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not cancel the event. Try again.")
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    expect(onCancelEvent).toHaveBeenCalledWith("e1")
  })

  it("time selects step 15 minutes and keep an off-grid time selected", async () => {
    const start = new Date(2026, 11, 9, 10, 7).toISOString()
    const end = new Date(2026, 11, 9, 11, 7).toISOString()
    const { onSave } = setup({ event: event({ start, end }) })
    await userEvent.click(screen.getByRole("button", { name: "Edit" }))
    const startSelect = screen.getByLabelText("Start")
    expect(startSelect).toHaveValue("10:07")
    const options = within(startSelect).getAllByRole("option")
    expect(options).toHaveLength(97)
    expect(options.slice(40, 43).map((o) => o.textContent)).toEqual(["10:00 AM", "10:07 AM", "10:15 AM"])
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ start, end }), "e1")
  })

  it("moving the start time keeps the duration", async () => {
    const { onSave } = setup({ initialStart: new Date(2026, 11, 9, 9), initialEnd: new Date(2026, 11, 9, 9, 30) })
    await userEvent.type(screen.getByLabelText("Title"), "Call")
    await userEvent.selectOptions(screen.getByLabelText("Start"), "14:00")
    expect(screen.getByLabelText("End")).toHaveValue("14:30")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave.mock.calls[0][0]).toMatchObject({ start: new Date(2026, 11, 9, 14).toISOString(), end: new Date(2026, 11, 9, 14, 30).toISOString() })
  })

  it("guest emails become chips and invalid ones block the save", async () => {
    const { onSave } = setup()
    await userEvent.type(screen.getByLabelText("Title"), "Demo")
    await userEvent.type(screen.getByLabelText("Guests by email"), "ana@acme.test,nope{Enter}")
    expect(screen.getByRole("button", { name: "Remove ana@acme.test" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(screen.getByText("Check the guest emails")).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: "Remove nope" }))
    await userEvent.type(screen.getByLabelText("Guests by email"), "bea@acme.test")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave.mock.calls[0][0]).toMatchObject({ guestEmails: ["ana@acme.test", "bea@acme.test"] })
  })

  it("editing shows the event's people read-only and never sends memberIds", async () => {
    const members = [
      { id: "u1", name: "Ana Souza", email: "ana@acme.test", image: null },
      { id: "u2", name: "Bruno Lima", email: "bruno@acme.test", image: null },
      { id: "u3", name: "Carla Dias", email: "carla@acme.test", image: null },
    ]
    const { onSave } = setup({ members, event: event({ memberIds: ["u1", "u2"] }) })
    await userEvent.click(screen.getByRole("button", { name: "Edit" }))
    expect(screen.getByText("Bruno Lima")).toBeInTheDocument()
    expect(screen.queryByText("Ana Souza")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Remove Bruno Lima" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Add people" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave.mock.calls[0][0]).not.toHaveProperty("memberIds")
  })

  it("editing an event with only its owner shows no people field", async () => {
    const members = [{ id: "u1", name: "Ana Souza", email: "ana@acme.test", image: null }]
    setup({ members, event: event({ memberIds: ["u1"] }) })
    await userEvent.click(screen.getByRole("button", { name: "Edit" }))
    expect(screen.queryByText("Team members")).not.toBeInTheDocument()
  })

  it("the people list renders inside the dialog so it can scroll", async () => {
    setup({ members: [{ id: "u2", name: "Bruno Lima", email: "bruno@acme.test", image: null }] })
    await userEvent.click(screen.getByRole("button", { name: "Add people" }))
    expect(within(screen.getByRole("dialog", { name: "New event" })).getByRole("listbox")).toBeInTheDocument()
  })

  it("merges the typed guest with the chips without case duplicates", async () => {
    const { onSave } = setup()
    await userEvent.type(screen.getByLabelText("Title"), "Demo")
    await userEvent.type(screen.getByLabelText("Guests by email"), "ana@acme.test{Enter}ANA@acme.test")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave.mock.calls[0][0]).toMatchObject({ guestEmails: ["ana@acme.test"] })
  })

  it("a busy-only event shows Busy and no actions", () => {
    setup({ event: event({ title: "", busyOnly: true, editable: false }) })
    expect(screen.getByRole("heading", { name: "Busy" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument()
  })

  it("a rejected save resets the busy state and shows the generic save error", async () => {
    const { onSave } = setup()
    onSave.mockRejectedValueOnce(new Error("boom"))
    await userEvent.type(screen.getByLabelText("Title"), "Demo")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(await screen.findByText("We could not save the event. Try again.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled()
  })
})
