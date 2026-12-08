import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { PublicBookingPage } from "./PublicBookingView"
import { PublicBookingView } from "./PublicBookingView"

const page: PublicBookingPage = {
  title: "Intro call",
  durationMinutes: 30,
  timezone: "America/New_York",
  location: { kind: "jsynq_video" },
  company: { name: "Acme Co", logoUrl: null },
}

// 2030-06-10 15:00 UTC = 12:00 in Sao Paulo (-03), 11:00 in New York (-04).
const SLOT = { start: "2030-06-10T15:00:00.000Z", end: "2030-06-10T15:30:00.000Z" }

const json = (status: number, body: unknown) => Promise.resolve({ ok: status < 400, status, json: async () => body } as Response)
const slotsBody = (slots = [SLOT]) => ({ success: true, data: { slots, timezone: "America/New_York", unavailable: null } })
const errBody = (status: number, code: string) => ({ error: true, code: status, message: "raw server text", reference: code, details: { code } })

let fetchMock: jest.Mock

beforeEach(() => {
  jest.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({ timeZone: "America/Sao_Paulo" } as Intl.ResolvedDateTimeFormatOptions)
  fetchMock = jest.fn()
  global.fetch = fetchMock as unknown as typeof fetch
})
afterEach(() => jest.restoreAllMocks())

async function pickSlotAndFill() {
  const slot = await screen.findByRole("button", { name: /12:00/ })
  fireEvent.click(slot)
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ana" } })
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ana@x.co" } })
  fireEvent.change(screen.getByLabelText("WhatsApp"), { target: { value: "+5511999999999" } })
}

describe("PublicBookingView", () => {
  it("shows slot in visitor zone", async () => {
    fetchMock.mockReturnValue(json(200, slotsBody()))
    render(<PublicBookingView token="tok" page={page} language="english" />)
    expect(await screen.findByRole("button", { name: /12:00/ })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /11:00/ })).not.toBeInTheDocument()
    expect(String(fetchMock.mock.calls[0][0])).toContain("/api/attende/public/booking/tok/slots")
    expect(String(fetchMock.mock.calls[0][0])).toContain("timeZone=America%2FSao_Paulo")
    expect(screen.getByText("Acme Co")).toBeInTheDocument()
  })

  it("books and confirms the same time with a generic video label", async () => {
    fetchMock.mockReturnValueOnce(json(200, slotsBody())).mockReturnValueOnce(json(201, { success: true, data: { startTime: SLOT.start, endTime: SLOT.end } }))
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickSlotAndFill()
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }))
    expect(await screen.findByText("Booking confirmed")).toBeInTheDocument()
    expect(screen.getByText(/12:00/)).toBeInTheDocument()
    expect(screen.getAllByText("Video call").length).toBeGreaterThan(0)
    const body = JSON.parse(fetchMock.mock.calls[1][1].body)
    expect(body).toMatchObject({ startTime: SLOT.start, visitorTimeZone: "America/Sao_Paulo", name: "Ana", email: "ana@x.co", phone: "+5511999999999", website: "" })
  })

  it("asks for the WhatsApp number before booking", async () => {
    fetchMock.mockReturnValueOnce(json(200, slotsBody()))
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickSlotAndFill()
    fireEvent.change(screen.getByLabelText("WhatsApp"), { target: { value: "  " } })
    fireEvent.submit(screen.getByRole("button", { name: "Confirm booking" }).closest("form")!)
    expect(await screen.findByText("Fill in your name, a valid email and your WhatsApp.")).toBeInTheDocument()
    expect(screen.getByLabelText("WhatsApp")).toBeRequired()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("reloads slots on SLOT_TAKEN", async () => {
    fetchMock
      .mockReturnValueOnce(json(200, slotsBody()))
      .mockReturnValueOnce(json(409, errBody(409, "SLOT_TAKEN")))
      .mockReturnValueOnce(json(200, slotsBody([{ start: "2030-06-10T16:00:00.000Z", end: "2030-06-10T16:30:00.000Z" }])))
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickSlotAndFill()
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }))
    expect(await screen.findByText("This time was just taken, choose another")).toBeInTheDocument()
    expect(await screen.findByRole("button", { name: /13:00/ })).toBeInTheDocument()
    expect(screen.queryByText("raw server text")).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("shows busy message on BOOKING_BUSY", async () => {
    fetchMock.mockReturnValueOnce(json(200, slotsBody())).mockReturnValueOnce(json(429, errBody(429, "BOOKING_BUSY")))
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickSlotAndFill()
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }))
    expect(await screen.findByText("Too many bookings right now, try again in a minute")).toBeInTheDocument()
  })

  it("renders a link location as a link and in person as text", async () => {
    fetchMock.mockReturnValue(json(200, slotsBody()))
    const { unmount } = render(<PublicBookingView token="tok" page={{ ...page, location: { kind: "link", url: "https://meet.example.com/x" } }} language="english" />)
    expect(await screen.findByRole("link", { name: "https://meet.example.com/x" })).toHaveAttribute("href", "https://meet.example.com/x")
    unmount()
    render(<PublicBookingView token="tok" page={{ ...page, location: { kind: "in_person", address: "Rua A, 10" } }} language="english" />)
    expect(await screen.findByText("Rua A, 10")).toBeInTheDocument()
  })

  it("translates to pt and keeps the honeypot hidden", async () => {
    fetchMock.mockReturnValue(json(200, slotsBody()))
    render(<PublicBookingView token="tok" page={page} language="portuguese" />)
    expect(await screen.findByRole("button", { name: /12:00/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /12:00/ }))
    expect(screen.getByRole("button", { name: "Confirmar agendamento" })).toBeInTheDocument()
    const honeypot = document.querySelector('input[name="website"]') as HTMLInputElement
    expect(honeypot.value).toBe("")
    expect(honeypot.closest("[aria-hidden='true']")).not.toBeNull()
  })

  it("no JSYNQ text on the page", async () => {
    fetchMock.mockReturnValue(json(200, slotsBody()))
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await screen.findByRole("button", { name: /12:00/ })
    expect(document.body.innerHTML.toLowerCase()).not.toContain("jsynq")
    await waitFor(() => expect(fetchMock.mock.calls.every(([url]) => String(url).startsWith("/api/attende/"))).toBe(true))
  })
})
