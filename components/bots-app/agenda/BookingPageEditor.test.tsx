import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AgendaBookingPage } from "lib/attende/calendar/types"
import { WeeklyAvailabilityEditor } from "./booking/WeeklyAvailabilityEditor"
import { BookingPageEditor } from "./BookingPageEditor"
import { BookingPagesList } from "./BookingPagesList"

// The switches and checkboxes (radix) measure themselves; jsdom has no ResizeObserver.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))
jest.mock("app/utils/showToast", () => ({ showToast: jest.fn() }))
jest.mock("components/automations/ui/useAutomationsT", () => ({ useAutomationsT: () => ({ t: (k: string) => k }) }))
jest.mock("components/automations/bot/useBotLookups", () => ({ useBotLookups: () => ({}) }))
jest.mock("components/automations/bot/BotInspectorControls", () => ({ StagePicker: () => <div data-testid="stage-picker" /> }))
jest.mock("actions/projects/getProjects", () => ({ getProjectsAction: async () => ({ success: true, data: [] }) }))

const mockLoadPages = jest.fn()
const mockUpdatePage = jest.fn()
const mockDeletePage = jest.fn()
jest.mock("actions/attende/calendar", () => ({
  loadBookingPagesAction: (...a: unknown[]) => mockLoadPages(...a),
  createBookingPageAction: jest.fn(),
  updateBookingPageAction: (...a: unknown[]) => mockUpdatePage(...a),
  deleteBookingPageAction: (...a: unknown[]) => mockDeletePage(...a),
}))

const page: AgendaBookingPage = {
  id: "a".repeat(24),
  token: "tok",
  title: "Intro call",
  durationMinutes: 30,
  timezone: "America/Sao_Paulo",
  isActive: true,
  location: { kind: "jsynq_video" },
  availability: [{ day: 1, windows: [{ start: "09:00", end: "17:00" }] }],
  bufferMinutes: 0,
  maxBookingsPerDay: null,
  maxAdvance: { value: 30, unit: "days" },
  ownerId: "b".repeat(24),
  memberIds: [],
  crm: null,
  publicUrl: "https://attende.test/agendar/tok",
}

const overlapping = [{ day: 1, windows: [{ start: "09:00", end: "12:00" }, { start: "11:00", end: "14:00" }] }]

describe("booking pages", () => {
  beforeEach(() => jest.clearAllMocks())

  it("weekly hours rejects overlapping windows", async () => {
    const onSave = jest.fn()
    render(<WeeklyAvailabilityEditor value={overlapping} onChange={jest.fn()} language="english" t={(k, r) => (r?.day ? `${k}:${r.day}` : k)} />)
    expect(screen.getByRole("alert")).toHaveTextContent("agendaHoursOverlap")

    render(<BookingPageEditor open onOpenChange={jest.fn()} page={{ ...page, availability: overlapping }} members={[]} onSave={onSave} />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getAllByRole("alert").some((a) => /overlap/i.test(a.textContent ?? ""))).toBe(true)
    // Stays on the first step: there is no way to save.
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument()
  })

  it("weekly hours: no open day blocks the next step", async () => {
    const onSave = jest.fn()
    render(<BookingPageEditor open onOpenChange={jest.fn()} page={{ ...page, availability: [] }} members={[]} onSave={onSave} />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(screen.getByRole("alert")).toHaveTextContent("Open at least one day")
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument()
  })

  it("an empty name is refused on the first step", async () => {
    render(<BookingPageEditor open onOpenChange={jest.fn()} page={null} members={[]} onSave={jest.fn()} />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(screen.getByRole("alert")).toHaveTextContent(/title/i)
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument()
  })

  it("save sends own link as location kind link", async () => {
    const onSave = jest.fn().mockResolvedValue(null)
    render(<BookingPageEditor open onOpenChange={jest.fn()} page={page} members={[]} onSave={onSave} />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    await userEvent.selectOptions(screen.getByLabelText("Location"), "link")
    await userEvent.type(screen.getByLabelText("Meeting link"), "https://meet.example.com/room")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(onSave).toHaveBeenCalled())
    const [input, id] = onSave.mock.calls[0]
    expect(id).toBe(page.id)
    expect(input.location).toEqual({ kind: "link", url: "https://meet.example.com/room" })
    expect(input.maxAdvance).toEqual({ value: 30, unit: "days" })
    expect(input).toMatchObject({ title: "Intro call", durationMinutes: 30, timezone: "America/Sao_Paulo", bufferMinutes: 0, maxBookingsPerDay: null, crm: null, memberIds: [], ownerId: page.ownerId })
    // Unchanged: not sent, so the save never undoes a switch flipped on the card meanwhile.
    expect(input).not.toHaveProperty("isActive")
  })

  it("a link without https is flagged inline and not saved", async () => {
    const onSave = jest.fn()
    render(<BookingPageEditor open onOpenChange={jest.fn()} page={page} members={[]} onSave={onSave} />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    await userEvent.selectOptions(screen.getByLabelText("Location"), "link")
    await userEvent.type(screen.getByLabelText("Meeting link"), "http://meet.example.com/room")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole("alert")).toHaveTextContent("https://")
  })

  it("a server error stays in the editor", async () => {
    const onSave = jest.fn().mockResolvedValue("agendaPageNotFound")
    const onOpenChange = jest.fn()
    render(<BookingPageEditor open onOpenChange={onOpenChange} page={page} members={[]} onSave={onSave} />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("This page no longer exists.")
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("a new page sends no crm, a 30 minute default and the buffer and daily limit", async () => {
    const onSave = jest.fn().mockResolvedValue(null)
    render(<BookingPageEditor open onOpenChange={jest.fn()} page={null} members={[]} onSave={onSave} />)
    await userEvent.type(screen.getByLabelText("Page name"), "Demo")
    await userEvent.click(screen.getByRole("checkbox", { name: "Add a buffer between bookings" }))
    await userEvent.click(screen.getByRole("checkbox", { name: "Limit bookings per day" }))
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(onSave).toHaveBeenCalled())
    const [input, id] = onSave.mock.calls[0]
    expect(id).toBeUndefined()
    expect(input).toMatchObject({ title: "Demo", durationMinutes: 30, bufferMinutes: 15, maxBookingsPerDay: 5, location: { kind: "jsynq_video" }, isActive: true })
    expect(input).not.toHaveProperty("crm")
    expect(input).not.toHaveProperty("ownerId")
  })

  it("editing sends isActive when the switch changed it", async () => {
    const onSave = jest.fn().mockResolvedValue(null)
    render(<BookingPageEditor open onOpenChange={jest.fn()} page={page} members={[]} onSave={onSave} />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    await userEvent.click(screen.getByRole("switch", { name: "Page active" }))
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0].isActive).toBe(false)
  })

  it("a buffer over 1440 minutes is refused", async () => {
    const onSave = jest.fn()
    render(<BookingPageEditor open onOpenChange={jest.fn()} page={{ ...page, bufferMinutes: 15 }} members={[]} onSave={onSave} />)
    const buffer = screen.getByLabelText("Buffer between bookings (minutes)")
    await userEvent.clear(buffer)
    await userEvent.type(buffer, "1441")
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(screen.getByRole("alert")).toHaveTextContent("The buffer can be at most 1440 minutes")
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument()
  })

  it("a daily limit over 1000 is refused", async () => {
    render(<BookingPageEditor open onOpenChange={jest.fn()} page={{ ...page, maxBookingsPerDay: 5 }} members={[]} onSave={jest.fn()} />)
    const limit = screen.getByLabelText("Maximum bookings per day")
    await userEvent.clear(limit)
    await userEvent.type(limit, "1001")
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(screen.getByRole("alert")).toHaveTextContent("The daily limit can be at most 1000 bookings")
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument()
  })

  it("copy link writes publicUrl to clipboard", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    render(<BookingPagesList pages={[page]} onEdit={jest.fn()} onUpdated={jest.fn()} onChanged={jest.fn()} />)
    await userEvent.click(await screen.findByRole("button", { name: /Copy link/ }))
    expect(writeText).toHaveBeenCalledWith("https://attende.test/agendar/tok")
  })

  it("the switch pauses a page and swaps in the server copy", async () => {
    const onUpdated = jest.fn()
    render(<BookingPagesList pages={[page]} onEdit={jest.fn()} onUpdated={onUpdated} onChanged={jest.fn()} />)
    let answer: (v: unknown) => void = () => {}
    mockUpdatePage.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const toggle = screen.getByRole("switch", { name: "Page Intro call is active" })
    await userEvent.click(toggle)
    expect(mockUpdatePage).toHaveBeenCalledWith(page.id, { isActive: false })
    // Disabled while the request runs: a second click sends nothing.
    expect(toggle).toBeDisabled()
    await userEvent.click(toggle)
    expect(mockUpdatePage).toHaveBeenCalledTimes(1)
    answer({ success: true, data: { ...page, isActive: false } })
    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith({ ...page, isActive: false }))
    await waitFor(() => expect(toggle).not.toBeDisabled())
  })

  it("delete asks first, then deletes and reloads", async () => {
    const onChanged = jest.fn()
    mockDeletePage.mockResolvedValue({ success: true })
    render(<BookingPagesList pages={[page]} onEdit={jest.fn()} onUpdated={jest.fn()} onChanged={onChanged} />)
    await userEvent.click(screen.getByRole("button", { name: "Delete: Intro call" }))
    expect(mockDeletePage).not.toHaveBeenCalled()
    const dialog = await screen.findByRole("alertdialog")
    await userEvent.click(within(dialog).getByRole("button", { name: "Yes, delete page" }))
    expect(mockDeletePage).toHaveBeenCalledWith(page.id)
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
  })

  it("edit and new open the editor", async () => {
    const onEdit = jest.fn()
    render(<BookingPagesList pages={[page]} onEdit={onEdit} onUpdated={jest.fn()} onChanged={jest.fn()} />)
    await userEvent.click(screen.getByRole("button", { name: "Edit: Intro call" }))
    expect(onEdit).toHaveBeenLastCalledWith(page)
    await userEvent.click(screen.getByRole("button", { name: "New booking page" }))
    expect(onEdit).toHaveBeenLastCalledWith(null)
  })
})
