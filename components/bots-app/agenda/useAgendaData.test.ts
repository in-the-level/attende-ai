import { act, renderHook, waitFor } from "@testing-library/react"
import { loadAgendaEventsAction } from "actions/attende/calendar"
import type { AgendaEvent } from "lib/attende/calendar/types"
import { AGENDA_LOAD_TIMEOUT_MS, useAgendaData } from "./useAgendaData"

jest.mock("actions/attende/calendar", () => ({ loadAgendaEventsAction: jest.fn() }))
const load = loadAgendaEventsAction as jest.MockedFunction<typeof loadAgendaEventsAction>

const ev = (id: string, title = id): AgendaEvent => ({
  id,
  title,
  start: "2026-12-09T10:00:00.000Z",
  end: "2026-12-09T11:00:00.000Z",
  allDay: false,
  location: null,
  ownerId: "u1",
  memberIds: ["u1"],
  guests: [],
  origin: "team",
  editable: true,
  busyOnly: false,
})

const deferred = <T>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

beforeEach(() => load.mockReset())

describe("useAgendaData", () => {
  it("holds the load while disabled, then loads once enabled", async () => {
    load.mockResolvedValue({ success: true, data: [] })
    const { result, rerender } = renderHook((p: { enabled: boolean }) => useAgendaData({ from: "F", to: "T", enabled: p.enabled }), {
      initialProps: { enabled: false },
    })
    await act(async () => {
      await Promise.resolve()
    })
    expect(load).not.toHaveBeenCalled()
    expect(result.current.loading).toBe(true)
    rerender({ enabled: true })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(load).toHaveBeenCalledTimes(1)
  })

  it("loads the range with the member filter and exposes the events", async () => {
    load.mockResolvedValue({ success: true, data: [ev("a")] })
    const { result } = renderHook(() => useAgendaData({ from: "F", to: "T", memberIds: ["m1", "m2"] }))
    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(load).toHaveBeenCalledWith("F", "T", ["m1", "m2"])
    expect(result.current.events.map((e) => e.id)).toEqual(["a"])
    expect(result.current.failed).toBe(false)
  })

  it("sends no filter for an empty member list and does not reload for an equal new array", async () => {
    load.mockResolvedValue({ success: true, data: [] })
    const { rerender, result } = renderHook((ids: string[]) => useAgendaData({ from: "F", to: "T", memberIds: ids }), {
      initialProps: [] as string[],
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(load).toHaveBeenCalledWith("F", "T", undefined)
    rerender([])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it("ignores a slower, older response", async () => {
    const first = deferred<Awaited<ReturnType<typeof loadAgendaEventsAction>>>()
    const second = deferred<Awaited<ReturnType<typeof loadAgendaEventsAction>>>()
    load.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { rerender, result } = renderHook((range: { from: string }) => useAgendaData({ from: range.from, to: "T" }), {
      initialProps: { from: "old" },
    })
    rerender({ from: "new" })
    await act(async () => second.resolve({ success: true, data: [ev("new")] }))
    await act(async () => first.resolve({ success: true, data: [ev("old")] }))
    expect(result.current.events.map((e) => e.id)).toEqual(["new"])
    expect(result.current.loading).toBe(false)
  })

  it("flags a failed load and keeps the previous events; reload retries", async () => {
    load
      .mockResolvedValueOnce({ success: true, data: [ev("a")] })
      .mockResolvedValueOnce({ success: false, status: 500, message: "x" } as never)
    const { result, rerender } = renderHook((range: { from: string }) => useAgendaData({ from: range.from, to: "T" }), {
      initialProps: { from: "F1" },
    })
    await waitFor(() => expect(result.current.events).toHaveLength(1))
    rerender({ from: "F2" })
    await waitFor(() => expect(result.current.failed).toBe(true))
    expect(result.current.events.map((e) => e.id)).toEqual(["a"])
    load.mockResolvedValueOnce({ success: true, data: [ev("b")] })
    await act(async () => result.current.reload())
    expect(result.current.failed).toBe(false)
    expect(result.current.events.map((e) => e.id)).toEqual(["b"])
  })

  it("treats a thrown action as a failed load", async () => {
    load.mockRejectedValueOnce(new Error("network"))
    const { result } = renderHook(() => useAgendaData({ from: "F", to: "T" }))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.failed).toBe(true)
    expect(result.current.events).toEqual([])
  })

  it("ignores an older request that rejects after a newer one succeeded", async () => {
    let rejectOld!: (e: Error) => void
    load
      .mockReturnValueOnce(new Promise((_, reject) => (rejectOld = reject)))
      .mockResolvedValueOnce({ success: true, data: [ev("new")] })
    const { rerender, result } = renderHook((range: { from: string }) => useAgendaData({ from: range.from, to: "T" }), {
      initialProps: { from: "old" },
    })
    rerender({ from: "new" })
    await waitFor(() => expect(result.current.events.map((e) => e.id)).toEqual(["new"]))
    await act(async () => rejectOld(new Error("late")))
    expect(result.current.failed).toBe(false)
    expect(result.current.loading).toBe(false)
  })

  it("replaces one event by id", async () => {
    load.mockResolvedValue({ success: true, data: [ev("a"), ev("b")] })
    const { result } = renderHook(() => useAgendaData({ from: "F", to: "T" }))
    await waitFor(() => expect(result.current.events).toHaveLength(2))
    act(() => result.current.replaceEvent(ev("b", "Moved")))
    expect(result.current.events.map((e) => e.title)).toEqual(["a", "Moved"])
  })

  it("gives up after the timeout so the screen can offer a retry, and ignores the late answer", async () => {
    jest.useFakeTimers()
    try {
      const slow = deferred<Awaited<ReturnType<typeof loadAgendaEventsAction>>>()
      load.mockReturnValueOnce(slow.promise)
      const { result } = renderHook(() => useAgendaData({ from: "F", to: "T" }))
      expect(result.current.loading).toBe(true)
      await act(async () => {
        jest.advanceTimersByTime(AGENDA_LOAD_TIMEOUT_MS)
      })
      expect(result.current.loading).toBe(false)
      expect(result.current.failed).toBe(true)
      await act(async () => {
        slow.resolve({ success: true, data: [ev("late")] })
      })
      expect(result.current.events).toEqual([])
    } finally {
      jest.useRealTimers()
    }
  })
})

