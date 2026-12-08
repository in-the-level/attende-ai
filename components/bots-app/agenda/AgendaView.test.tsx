import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { addDays, startOfWeek } from "lib/attende/calendar/model"
import type { AgendaEvent } from "lib/attende/calendar/types"
import { AgendaView } from "./AgendaView"

jest.mock("context/UserLanguageContext", () => ({ useUserLanguage: () => ({ userLanguage: "english" }) }))
jest.mock("app/utils/showToast", () => ({ showToast: jest.fn() }))
const mockLoad = jest.fn()
jest.mock("./BookingPagesList", () => ({ BookingPagesList: () => <div data-testid="pages" /> }))
jest.mock("actions/attende/calendar", () => ({
  loadAgendaEventsAction: (...a: unknown[]) => mockLoad(...a),
  loadAgendaMembersAction: async () => ({ success: true, data: [] }),
  createAgendaEventAction: jest.fn(),
  updateAgendaEventAction: jest.fn(),
  cancelAgendaEventAction: jest.fn(),
}))

const deferred = <T,>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}
const nextWeekDay = () => addDays(startOfWeek(new Date()), 9)
const nextWeekEvent = (id: string, title: string): AgendaEvent => ({
  id,
  title,
  start: new Date(nextWeekDay().setHours(10, 0, 0, 0)).toISOString(),
  end: null,
  allDay: false,
  location: null,
  ownerId: "u1",
  guests: [],
  origin: "team",
  editable: true,
  busyOnly: false,
})

describe("AgendaView", () => {
  it("ignores a stale load that resolves after a newer one", async () => {
    const first = deferred<unknown>()
    const second = deferred<unknown>()
    mockLoad.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    render(<AgendaView />)
    await userEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(mockLoad).toHaveBeenCalledTimes(2)
    await act(async () => second.resolve({ success: true, data: [nextWeekEvent("n", "Newer")] }))
    await act(async () => first.resolve({ success: true, data: [nextWeekEvent("o", "Older")] }))
    expect(screen.getByText("Newer")).toBeInTheDocument()
    expect(screen.queryByText("Older")).not.toBeInTheDocument()
  })
})
