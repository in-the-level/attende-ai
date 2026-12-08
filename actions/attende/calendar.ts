"use server"

import type { AgendaBookingPage, AgendaEvent, AgendaEventInput, BookingPageInput, CalendarMember } from "lib/attende/calendar/types"
import type { AttendeActionResult } from "lib/attende/result"
import { apiRequest, attendeGet, attendePatch, attendePost } from "lib/attende/serverApi"

const ID_RE = /^[a-f0-9]{24}$/i
const invalid = (reference: string) => ({ success: false as const, status: 400, reference })
const validDate = (v: string) => typeof v === "string" && !Number.isNaN(Date.parse(v))

/** The team's events of a range (the API refuses more than 62 days). */
export async function loadAgendaEventsAction(from: string, to: string, memberIds?: string[]): Promise<AttendeActionResult<AgendaEvent[]>> {
  if (!validDate(from) || !validDate(to)) return invalid("RANGE_INVALID")
  if (memberIds?.some((id) => !ID_RE.test(id))) return invalid("MEMBER_INVALID")
  const res = await attendeGet<{ events: AgendaEvent[] }>("/attende/calendar/events", { from, to, memberIds })
  return res.success ? { success: true, data: res.data?.events ?? [] } : res
}

export async function createAgendaEventAction(input: AgendaEventInput): Promise<AttendeActionResult<AgendaEvent>> {
  const res = await attendePost<{ event: AgendaEvent }>("/attende/calendar/events", input)
  return res.success ? { success: true, data: res.data.event } : res
}

export async function updateAgendaEventAction(id: string, input: AgendaEventInput): Promise<AttendeActionResult<AgendaEvent>> {
  if (!ID_RE.test(id)) return invalid("EVENT_INVALID")
  const res = await attendePatch<{ event: AgendaEvent }>(`/attende/calendar/events/${id}`, input)
  return res.success ? { success: true, data: res.data.event } : res
}

export async function cancelAgendaEventAction(id: string): Promise<AttendeActionResult<null>> {
  if (!ID_RE.test(id)) return invalid("EVENT_INVALID")
  const res = await apiRequest<null>("attende", "DELETE", `/attende/calendar/events/${id}`)
  return res.success ? { success: true, data: null } : res
}

export async function loadAgendaMembersAction(): Promise<AttendeActionResult<CalendarMember[]>> {
  const res = await attendeGet<{ members: CalendarMember[] }>("/attende/calendar/members")
  return res.success ? { success: true, data: res.data?.members ?? [] } : res
}

export async function loadBookingPagesAction(): Promise<AttendeActionResult<AgendaBookingPage[]>> {
  const res = await attendeGet<{ pages: AgendaBookingPage[] }>("/attende/calendar/pages")
  return res.success ? { success: true, data: res.data?.pages ?? [] } : res
}

export async function createBookingPageAction(input: BookingPageInput): Promise<AttendeActionResult<AgendaBookingPage>> {
  const res = await attendePost<{ page: AgendaBookingPage }>("/attende/calendar/pages", input)
  return res.success ? { success: true, data: res.data.page } : res
}

export async function updateBookingPageAction(id: string, input: BookingPageInput): Promise<AttendeActionResult<AgendaBookingPage>> {
  if (!ID_RE.test(id)) return invalid("PAGE_INVALID")
  const res = await attendePatch<{ page: AgendaBookingPage }>(`/attende/calendar/pages/${id}`, input)
  return res.success ? { success: true, data: res.data.page } : res
}

export async function deleteBookingPageAction(id: string): Promise<AttendeActionResult<null>> {
  if (!ID_RE.test(id)) return invalid("PAGE_INVALID")
  const res = await apiRequest<null>("attende", "DELETE", `/attende/calendar/pages/${id}`)
  return res.success ? { success: true, data: null } : res
}
