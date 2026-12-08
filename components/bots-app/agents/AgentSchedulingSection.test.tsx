import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { agentViewFixture } from "lib/attende/agents/fixtures"
import { AgentSchedulingSection } from "./AgentSchedulingSection"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))
const updateAttendeAgentSetupAction = jest.fn()
const getAttendeAgentAction = jest.fn()
jest.mock("actions/attende/agents", () => ({
  updateAttendeAgentSetupAction: (...a: unknown[]) => updateAttendeAgentSetupAction(...a),
  getAttendeAgentAction: (...a: unknown[]) => getAttendeAgentAction(...a),
}))
const loadBookingPagesAction = jest.fn()
jest.mock("actions/attende/calendar", () => ({ loadBookingPagesAction: (...a: unknown[]) => loadBookingPagesAction(...a) }))

const pages = [
  { id: "p1", title: "Intro call", isActive: true },
  { id: "p2", title: "Demo", isActive: true },
]
const agent = agentViewFixture({ calendar: { bookingPageId: null } })

beforeEach(() => {
  jest.clearAllMocks()
  loadBookingPagesAction.mockResolvedValue({ success: true, data: pages })
  getAttendeAgentAction.mockResolvedValue({ success: true, data: agent })
})

describe("AgentSchedulingSection", () => {
  it("toggle on requires a page", async () => {
    render(<AgentSchedulingSection agent={agent} onSaved={jest.fn()} />)
    await screen.findByRole("checkbox", { name: /^The agent can book/ })
    await userEvent.click(screen.getByRole("checkbox", { name: /^The agent can book/ }))
    expect(screen.getByLabelText("Booking page")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Save scheduling" })).toBeDisabled()
    expect(await screen.findByText("Choose a booking page to turn this on.")).toBeInTheDocument()
    expect(updateAttendeAgentSetupAction).not.toHaveBeenCalled()
  })

  it("no pages shows create link", async () => {
    loadBookingPagesAction.mockResolvedValue({ success: true, data: [] })
    render(<AgentSchedulingSection agent={agent} onSaved={jest.fn()} />)
    await userEvent.click(await screen.findByRole("checkbox", { name: /^The agent can book/ }))
    const link = await screen.findByRole("link", { name: "Create a booking page" })
    expect(link).toHaveAttribute("href", "/agenda?tab=pages")
  })

  it("save sends calendar.bookingPageId", async () => {
    const onSaved = jest.fn()
    updateAttendeAgentSetupAction.mockResolvedValue({ success: true, data: { ...agent, calendar: { bookingPageId: "p2" } } })
    render(<AgentSchedulingSection agent={agent} onSaved={onSaved} />)
    await userEvent.click(await screen.findByRole("checkbox", { name: /^The agent can book/ }))
    await userEvent.selectOptions(await screen.findByLabelText("Booking page"), "p2")
    await userEvent.click(screen.getByRole("button", { name: "Save scheduling" }))
    await waitFor(() => expect(updateAttendeAgentSetupAction).toHaveBeenCalled())
    expect(updateAttendeAgentSetupAction).toHaveBeenCalledWith("a1", { form: agent.form, calendar: { bookingPageId: "p2" } })
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
  })

  it("turning off sends null", async () => {
    const on = agentViewFixture({ calendar: { bookingPageId: "p1" } })
    getAttendeAgentAction.mockResolvedValue({ success: true, data: on })
    updateAttendeAgentSetupAction.mockResolvedValue({ success: true, data: agent })
    render(<AgentSchedulingSection agent={on} onSaved={jest.fn()} />)
    await userEvent.click(await screen.findByRole("checkbox", { name: /^The agent can book/ }))
    await userEvent.click(screen.getByRole("button", { name: "Save scheduling" }))
    await waitFor(() => expect(updateAttendeAgentSetupAction).toHaveBeenCalledWith("a1", { form: on.form, calendar: { bookingPageId: null } }))
  })

  it("maps BOOKING_PAGE_UNKNOWN to a translated error", async () => {
    updateAttendeAgentSetupAction.mockResolvedValue({ success: false, status: 400, code: "BOOKING_PAGE_UNKNOWN" })
    render(<AgentSchedulingSection agent={agent} onSaved={jest.fn()} />)
    await userEvent.click(await screen.findByRole("checkbox", { name: /^The agent can book/ }))
    await userEvent.selectOptions(await screen.findByLabelText("Booking page"), "p1")
    await userEvent.click(screen.getByRole("button", { name: "Save scheduling" }))
    expect(await screen.findByText("That booking page no longer exists. Choose another.")).toBeInTheDocument()
  })

  it("does not offer inactive pages", async () => {
    loadBookingPagesAction.mockResolvedValue({ success: true, data: [...pages, { id: "p3", title: "Old", isActive: false }] })
    render(<AgentSchedulingSection agent={agent} onSaved={jest.fn()} />)
    await userEvent.click(await screen.findByRole("checkbox", { name: /^The agent can book/ }))
    const select = await screen.findByLabelText("Booking page")
    await waitFor(() => expect(screen.getByRole("option", { name: "Demo" })).toBeInTheDocument())
    expect(Array.from((select as HTMLSelectElement).options).map((o) => o.value)).toEqual(["", "p1", "p2"])
  })

  it("warns when the saved page is switched off and keeps it as an option", async () => {
    loadBookingPagesAction.mockResolvedValue({ success: true, data: [...pages, { id: "p3", title: "Old", isActive: false }] })
    const on = agentViewFixture({ calendar: { bookingPageId: "p3" } })
    render(<AgentSchedulingSection agent={on} onSaved={jest.fn()} />)
    expect(await screen.findByText('The saved page "Old" is switched off, so the agent cannot book through it. Turn it on in Agenda or choose another page.')).toBeInTheDocument()
    const select = screen.getByLabelText("Booking page") as HTMLSelectElement
    expect(select.value).toBe("p3")
    expect(screen.getByRole("option", { name: "Old (off)" })).toBeInTheDocument()
  })

  it("warns when the saved page no longer exists and keeps its id as an option", async () => {
    const on = agentViewFixture({ calendar: { bookingPageId: "gone1" } })
    render(<AgentSchedulingSection agent={on} onSaved={jest.fn()} />)
    expect(await screen.findByText("The saved booking page no longer exists. Choose another page or turn scheduling off.")).toBeInTheDocument()
    const select = screen.getByLabelText("Booking page") as HTMLSelectElement
    expect(select.value).toBe("gone1")
    expect(screen.getByRole("option", { name: "Saved page (gone1)" })).toBeInTheDocument()
  })

  it("maps BOOKING_PAGE_INACTIVE to a translated error", async () => {
    updateAttendeAgentSetupAction.mockResolvedValue({ success: false, status: 400, code: "BOOKING_PAGE_INACTIVE" })
    render(<AgentSchedulingSection agent={agent} onSaved={jest.fn()} />)
    await userEvent.click(await screen.findByRole("checkbox", { name: /^The agent can book/ }))
    await userEvent.selectOptions(await screen.findByLabelText("Booking page"), "p1")
    await userEvent.click(screen.getByRole("button", { name: "Save scheduling" }))
    expect(await screen.findByText("That booking page is switched off. Turn it on in Agenda or choose another.")).toBeInTheDocument()
  })
})
