import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { PublicBookingPage } from "./PublicBookingView"
import { PublicBookingView } from "./PublicBookingView"
import { monthRange, zoneLabelAt } from "./publicBookingApi"

const page: PublicBookingPage = {
  title: "Intro call",
  durationMinutes: 30,
  timezone: "America/New_York",
  location: { kind: "jsynq_video" },
  company: { name: "Acme Co", logoUrl: null },
}

// A week from now at 15:00 UTC = 12:00 in Sao Paulo (-03, no DST); 10:00 or 11:00 in New York.
const day = new Date(Date.now() + 7 * 86_400_000)
const at = (hourUtc: number, minute = 0) => new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hourUtc, minute)).toISOString()
const SLOT = { start: at(15), end: at(15, 30) }
const LATER = { start: at(16), end: at(16, 30) }
const dayLabel = (locale: string) =>
  new Intl.DateTimeFormat(locale, { timeZone: "America/Sao_Paulo", weekday: "long", month: "long", day: "numeric" }).format(new Date(SLOT.start))

const json = (status: number, body: unknown) => Promise.resolve({ ok: status < 400, status, json: async () => body } as Response)
const slotsBody = (slots = [SLOT], unavailable: string | null = null) => ({ success: true, data: { slots, timezone: "America/New_York", unavailable } })
const errBody = (status: number, code: string) => ({ error: true, code: status, message: "raw server text", reference: code, details: { code } })

let fetchMock: jest.Mock
let slotResponses: Array<() => Promise<Response>>
let bookResponses: Array<() => Promise<Response>>

const slotCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).includes("/slots"))
const bookCalls = () => fetchMock.mock.calls.filter(([url]) => /\/book$/.test(String(url)))

beforeEach(() => {
  jest.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({ timeZone: "America/Sao_Paulo" } as Intl.ResolvedDateTimeFormatOptions)
  slotResponses = [() => json(200, slotsBody())]
  bookResponses = []
  // Routes by URL: each slots / book call takes the next queued answer; the last slots answer repeats.
  fetchMock = jest.fn((url: string) => {
    if (/\/book$/.test(String(url))) return (bookResponses.shift() ?? (() => json(500, {})))()
    const next = slotResponses.length > 1 ? slotResponses.shift()! : slotResponses[0]!
    return next()
  })
  global.fetch = fetchMock as unknown as typeof fetch
})
afterEach(() => {
  jest.restoreAllMocks()
  delete (window as { matchMedia?: unknown }).matchMedia
})

async function pickDayAndSlot(locale = "en-US", next = "Next") {
  const dayButton = await screen.findByRole("button", { name: dayLabel(locale) })
  await waitFor(() => expect(dayButton).toBeEnabled())
  fireEvent.click(dayButton)
  fireEvent.click(await screen.findByRole("button", { name: "12:00" }))
  fireEvent.click(screen.getByRole("button", { name: next }))
}

function fill(phone = "+5511999999999") {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ana" } })
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ana@x.co" } })
  fireEvent.change(screen.getByLabelText("WhatsApp"), { target: { value: phone } })
}

describe("PublicBookingView", () => {
  it("shows the slot in the visitor zone with the workspace branding", async () => {
    render(<PublicBookingView token="tok" page={page} language="english" />)
    expect(await screen.findByRole("button", { name: "12:00" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "11:00" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "10:00" })).not.toBeInTheDocument()
    const url = String(slotCalls()[0]![0])
    expect(url).toContain("/api/attende/public/booking/tok/slots")
    expect(url).toContain("timeZone=America%2FSao_Paulo")
    expect(screen.getByText("Acme Co")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Intro call" })).toBeInTheDocument()
    expect(screen.getByText(/Times shown in Sao Paulo \(GMT-3\)/)).toBeInTheDocument()
  })

  it("asks one month at a time, never from the past", () => {
    const now = new Date("2030-06-20T12:00:00.000Z")
    const { from, to } = monthRange(new Date(2030, 5, 1), now)
    expect(from.toISOString()).toBe(now.toISOString())
    expect(to.getTime() - from.getTime()).toBeLessThanOrEqual(32 * 86_400_000)
    const next = monthRange(new Date(2030, 6, 1), now)
    expect((next.to.getTime() - next.from.getTime()) / 86_400_000).toBeLessThan(33)
    expect(monthRange(new Date(2030, 4, 1), now).from >= monthRange(new Date(2030, 4, 1), now).to).toBe(true)
  })

  it("picks a day, a time, fills the form and confirms", async () => {
    bookResponses = [() => json(201, { success: true, data: { startTime: SLOT.start, endTime: SLOT.end } })]
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickDayAndSlot()
    fill()
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }))
    expect(await screen.findByText("Booking confirmed")).toBeInTheDocument()
    expect(screen.getByText("ana@x.co")).toBeInTheDocument()
    expect(screen.getByText(/12:00 - 12:30/)).toBeInTheDocument()
    expect(screen.getAllByText("Video call").length).toBeGreaterThan(0)
    const body = JSON.parse(bookCalls()[0]![1].body)
    expect(body).toMatchObject({ startTime: SLOT.start, visitorTimeZone: "America/Sao_Paulo", name: "Ana", email: "ana@x.co", phone: "+5511999999999", website: "" })
  })

  it("asks for the WhatsApp number before booking", async () => {
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickDayAndSlot()
    fill("  ")
    fireEvent.submit(screen.getByRole("button", { name: "Confirm booking" }).closest("form")!)
    expect(await screen.findByText("Fill in your name, a valid email and your WhatsApp.")).toBeInTheDocument()
    expect(screen.getByLabelText("WhatsApp")).toBeRequired()
    expect(bookCalls()).toHaveLength(0)
  })

  it("goes back from the form to the times", async () => {
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickDayAndSlot()
    fireEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(await screen.findByRole("button", { name: "12:00" })).toBeInTheDocument()
  })

  it("on SLOT_TAKEN returns to the times with a message and reloads them", async () => {
    slotResponses = [() => json(200, slotsBody()), () => json(200, slotsBody([LATER]))]
    bookResponses = [() => json(409, errBody(409, "SLOT_TAKEN"))]
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickDayAndSlot()
    fill()
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }))
    expect(await screen.findByText("This time was just taken, choose another")).toBeInTheDocument()
    expect(await screen.findByRole("button", { name: "13:00" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "12:00" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
    // The times panel still belongs to the picked day.
    expect(screen.getByRole("button", { name: dayLabel("en-US") })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("heading", { name: dayLabel("en-US") })).toBeInTheDocument()
    expect(screen.queryByText("raw server text")).not.toBeInTheDocument()
  })

  it("shows the busy message on BOOKING_BUSY and stays on the form", async () => {
    bookResponses = [() => json(429, errBody(429, "BOOKING_BUSY"))]
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickDayAndSlot()
    fill()
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }))
    expect(await screen.findByText("Too many bookings right now, try again in a minute")).toBeInTheDocument()
    expect(screen.getByLabelText("Name")).toHaveValue("Ana")
  })

  it("maps BOOKING_REJECTED and unknown failures without raw server text", async () => {
    bookResponses = [() => json(422, errBody(422, "BOOKING_REJECTED")), () => json(500, errBody(500, "SOMETHING"))]
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await pickDayAndSlot()
    fill()
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }))
    expect(await screen.findByText("The booking could not be completed, check your details and try again")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }))
    expect(await screen.findByText("Something went wrong, try again")).toBeInTheDocument()
    expect(screen.queryByText("raw server text")).not.toBeInTheDocument()
  })

  it("shows the unavailable state for an inactive page", async () => {
    slotResponses = [() => json(200, slotsBody([], "inactive"))]
    render(<PublicBookingView token="tok" page={page} language="english" />)
    expect(await screen.findByText("This page is not accepting bookings right now.")).toBeInTheDocument()
    expect(screen.getByText("Intro call")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument()
  })

  it("offers a retry when the times fail to load", async () => {
    slotResponses = [() => json(500, {}), () => json(200, slotsBody())]
    render(<PublicBookingView token="tok" page={page} language="english" />)
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("button", { name: "12:00" })).toBeInTheDocument()
  })

  it("on a phone shows the calendar first, then the times with a back button", async () => {
    window.matchMedia = jest.fn((query: string) => ({
      matches: query.includes("max-width"),
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    })) as unknown as typeof window.matchMedia
    render(<PublicBookingView token="tok" page={page} language="english" />)
    const dayButton = await screen.findByRole("button", { name: dayLabel("en-US") })
    await waitFor(() => expect(dayButton).toBeEnabled())
    expect(screen.queryByRole("button", { name: "12:00" })).not.toBeInTheDocument()
    fireEvent.click(dayButton)
    expect(await screen.findByRole("button", { name: "12:00" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: dayLabel("en-US") })).toHaveFocus()
    fireEvent.click(screen.getByRole("button", { name: "Back" }))
    const again = await screen.findByRole("button", { name: dayLabel("en-US") })
    await waitFor(() => expect(again).toHaveFocus())
  })

  it("after 3 empty months comes back to the current month with the no-times message", async () => {
    slotResponses = [() => json(200, slotsBody([]))]
    render(<PublicBookingView token="tok" page={page} language="english" />)
    expect(await screen.findByText("No times available right now.")).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled())
    // Current month, 3 months ahead, then the current month again.
    expect(slotCalls()).toHaveLength(5)
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
  })

  it("changing month clears the picked day and time", async () => {
    render(<PublicBookingView token="tok" page={page} language="english" />)
    fireEvent.click(await screen.findByRole("button", { name: "12:00" }))
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled()
    fireEvent.click(screen.getByRole("button", { name: "Next month" }))
    expect(await screen.findByText("Pick a date on the calendar")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "12:00" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
  })

  it("labels the zone with the offset of the meeting date, not today", () => {
    expect(zoneLabelAt("America/New_York", { start: "2030-07-10T15:00:00.000Z", end: "2030-07-10T15:30:00.000Z" })).toBe("New York (GMT-4)")
    expect(zoneLabelAt("America/New_York", { start: "2030-01-10T15:00:00.000Z", end: "2030-01-10T15:30:00.000Z" })).toBe("New York (GMT-5)")
    expect(zoneLabelAt("America/New_York", new Date(2030, 6, 10))).toBe("New York (GMT-4)")
  })

  it("renders a link location as a link and in person as text", async () => {
    const { unmount } = render(<PublicBookingView token="tok" page={{ ...page, location: { kind: "link", url: "https://meet.example.com/x" } }} language="english" />)
    expect(await screen.findByRole("link", { name: "https://meet.example.com/x" })).toHaveAttribute("href", "https://meet.example.com/x")
    unmount()
    render(<PublicBookingView token="tok" page={{ ...page, location: { kind: "in_person", address: "Rua A, 10" } }} language="english" />)
    expect(await screen.findByText("Rua A, 10")).toBeInTheDocument()
  })

  it("translates to pt and keeps the honeypot hidden", async () => {
    render(<PublicBookingView token="tok" page={page} language="portuguese" />)
    await pickDayAndSlot("pt-BR", "Próximo")
    expect(screen.getByRole("button", { name: "Confirmar agendamento" })).toBeInTheDocument()
    const honeypot = document.querySelector('input[name="website"]') as HTMLInputElement
    expect(honeypot.value).toBe("")
    expect(honeypot.closest("[aria-hidden='true']")).not.toBeNull()
  })

  it("no JSYNQ text on the page and only Attende routes are called", async () => {
    render(<PublicBookingView token="tok" page={page} language="english" />)
    await screen.findByRole("button", { name: "12:00" })
    expect(document.body.innerHTML.toLowerCase()).not.toContain("jsynq")
    await waitFor(() => expect(fetchMock.mock.calls.every(([url]) => String(url).startsWith("/api/attende/"))).toBe(true))
  })
})
