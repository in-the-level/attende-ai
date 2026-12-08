import type { CalendarLocation } from './location';

export type { CalendarLocation };

/** Machine codes for calendar errors (wire: `details.code` and `reference`). Later tasks add the rest. */
export const CALENDAR_ERROR_CODES = {
  LOCATION_INVALID: 'LOCATION_INVALID',
  RANGE_INVALID: 'RANGE_INVALID',
  EVENT_NOT_EDITABLE: 'EVENT_NOT_EDITABLE',
  PAGE_NOT_FOUND: 'PAGE_NOT_FOUND',
  SLOT_TAKEN: 'SLOT_TAKEN',
  BOOKING_BUSY: 'BOOKING_BUSY',
  BOOKING_UNAVAILABLE: 'BOOKING_UNAVAILABLE',
  BOOKING_REJECTED: 'BOOKING_REJECTED',
} as const;

export interface AgendaEvent {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  location: CalendarLocation | null;
  ownerId: string;
  ownerName?: string;
  /** Everyone whose agenda holds the event: the owner plus JSYNQ `visibleFor` (deduped). */
  memberIds: string[];
  guests: { name?: string; email?: string }[];
  origin: 'team' | 'booking_page' | 'agent';
  cardId?: string;
  editable: boolean;
  busyOnly: boolean;
}

export interface AgendaBookingPage {
  id: string;
  token: string;
  title: string;
  durationMinutes: number;
  timezone: string;
  isActive: boolean;
  location: CalendarLocation;
  availability: { day: number; windows: { start: string; end: string }[] }[];
  bufferMinutes: number;
  maxBookingsPerDay: number | null;
  maxAdvance: { value: number; unit: string };
  ownerId: string;
  memberIds: string[];
  crm: { projectId: string; boardId: string; columnId: string } | null;
  publicUrl: string;
}
