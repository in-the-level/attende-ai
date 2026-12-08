import type { CalendarLocation } from './location';

export type { CalendarLocation };

export interface AgendaEvent {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  location: CalendarLocation | null;
  ownerId: string;
  ownerName?: string;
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
