/** UI-facing calendar types. Type-only re-export: never pull runtime server code (the server module imports `server-only`). */
import type { AgendaBookingPage, AgendaEvent, CalendarLocation } from "server/modules/calendar/types"

export type { AgendaBookingPage, AgendaEvent, CalendarLocation }

export type CalendarMember = { id: string; name: string; email: string; image: string | null }

/** Body of POST/PATCH `/api/attende/calendar/events`. */
export type AgendaEventInput = {
  title?: string
  start?: string
  end?: string
  allDay?: boolean
  description?: string
  location?: CalendarLocation
  guestEmails?: string[]
  memberIds?: string[]
}

export type AgendaView = "week" | "month" | "day"
