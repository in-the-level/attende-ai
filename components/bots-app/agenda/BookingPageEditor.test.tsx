import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AgendaBookingPage } from "lib/attende/calendar/types"
import { BookingPageEditor } from "./BookingPageEditor"
import { BookingPagesList } from "./BookingPagesList"
import { WeeklyHoursEditor } from "./WeeklyHoursEditor"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))
jest.mock("app/utils/showToast", () => ({ showToast: jest.fn() }))
jest.mock("components/automations/ui/useAutomationsT", () => ({ useAutomationsT: () => ({ t: (k: string) => k }) }))
jest.mock("components/automations/bot/useBotLookups", () => ({ useBotLookups: () => ({}) }))
jest.mock("components/automations/bot/BotInspectorControls", () => ({ StagePicker: () => <div data-testid="stage-picker" /> }))
jest.mock("actions/projects/getProjects", () => ({ getProjectsAction: async () => ({ success: true, data: [] }) }))

const mockLoadPages = jest.fn()
jest.mock("actions/attende/calendar", () => ({
  loadBookingPagesAction: (...a: unknown[]) => mockLoadPages(...a),
  createBookingPageAction: jest.fn(),
  updateBookingPageAction: jest.fn(),
  deleteBookingPageAction: jest.fn(),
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

describe("booking pages", () => {
  it("weekly hours rejects overlapping windows", async () => {
    const onSave = jest.fn()
    render(<WeeklyHoursEditor value={[{ day: 1, windows: [{ start: "09:00", end: "12:00" }, { start: "11:00", end: "14:00" }] }]} onChange={jest.fn()} showError t={(k, r) => (r?.day ? `${k}:${r.day}` : k)} />)
    expect(screen.getByRole("alert")).toHaveTextContent("agendaHoursOverlap")

    render(<BookingPageEditor open onOpenChange={jest.fn()} page={{ ...page, availability: [{ day: 1, windows: [{ start: "09:00", end: "12:00" }, { start: "11:00", end: "14:00" }] }] }} members={[]} onSave={onSave} />)
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getAllByRole("alert").some((a) => /overlap/i.test(a.textContent ?? ""))).toBe(true)
  })

  it("save sends own link as location kind link", async () => {
    const onSave = jest.fn().mockResolvedValue(null)
    render(<BookingPageEditor open onOpenChange={jest.fn()} page={page} members={[]} onSave={onSave} />)
    await userEvent.selectOptions(screen.getByLabelText("Location"), "link")
    await userEvent.type(screen.getByLabelText("Meeting link"), "https://meet.example.com/room")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(onSave).toHaveBeenCalled())
    const [input, id] = onSave.mock.calls[0]
    expect(id).toBe(page.id)
    expect(input.location).toEqual({ kind: "link", url: "https://meet.example.com/room" })
    expect(input.maxAdvance).toEqual({ value: 30, unit: "days" })
  })

  it("copy link writes publicUrl to clipboard", async () => {
    mockLoadPages.mockResolvedValue({ success: true, data: [page] })
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    render(<BookingPagesList members={[]} />)
    await userEvent.click(await screen.findByRole("button", { name: /Copy link/ }))
    expect(writeText).toHaveBeenCalledWith("https://attende.test/agendar/tok")
  })
})
