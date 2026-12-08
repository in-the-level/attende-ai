/**
 * Shapes of JSYNQ's meetings (`calendars` collection), calendar books, booking pages and public bookings,
 * as `origin/staging` returns and validates them (`scheduleMeeting` Joi, `createBookingPageSchema` and
 * `createBookingSchema` zod). Only the fields the Attende reads or writes are listed.
 */

export type JsynqCalendarAccessLevel = 'none' | 'busy' | 'details';

/** A person on an event: populated user, or a bare id. */
export type JsynqMeetingPerson = string | { _id?: string; id?: string; name?: string; email?: string; image?: string | null };

export type JsynqMeeting = {
  _id: string;
  title?: string;
  date?: string;
  startTime: string;
  /** ISO date, or the literal `'All day'`. */
  endTime: string;
  description?: string;
  createdBy?: JsynqMeetingPerson;
  scheduledBy?: JsynqMeetingPerson | null;
  calendarBookId?: string | null;
  invitees?: JsynqMeetingPerson[];
  outsideInvitees?: string[];
  contactIds?: string[];
  location?: string;
  room?: string;
  scope?: 'personal' | 'workspace';
  eventType?: 'meeting' | 'outOfOffice' | 'task';
  timeZone?: string | null;
  canceled?: boolean;
  /** Set by JSYNQ on events a colleague shares at level `busy`: only ids, times, `eventType` and this flag are filled. */
  isRedacted?: boolean;
  /** With `collaboratorIds`: the requested people whose agenda shows the event. */
  visibleFor?: string[];
  /** Set on events an agent booked. */
  agentThreadId?: string | null;
  cardId?: string | null;
  projectId?: string | null;
};

/** Body of `POST` / `PUT /api/meetings` (`scheduleMeeting`). */
export type JsynqMeetingInput = {
  title: string;
  date: string;
  startTime: string;
  endTime?: string;
  description?: string;
  /** 24-hex user ids. */
  invitees?: string[];
  outsideInvitees?: string[];
  coHosts?: string[];
  calendarBookId?: string | null;
  contactIds?: string[];
  location?: string;
  /** false = no video room; without it JSYNQ mints one. */
  createVideoRoom?: boolean;
  /** Edit only: `null` removes the room. */
  room?: string | null;
  scope?: 'personal' | 'workspace';
  projectId?: string | null;
  cardId?: string | null;
  recurrenceRule?: string | null;
  timeZone?: string | null;
  endTimeZone?: string | null;
  eventType?: 'meeting' | 'outOfOffice' | 'task';
  isVisible?: boolean;
  isPrivate?: boolean;
  isPublic?: boolean;
  allowConflict?: boolean;
};

export type JsynqCalendarBook = {
  id: string;
  /** Null only for the default calendar. */
  name: string | null;
  color: string;
  timeZone?: string | null;
  description?: string | null;
  isDefault: boolean;
  defaultAccessLevel: JsynqCalendarAccessLevel;
};

export type JsynqBookingLocationType = 'jsynq-video' | 'in-person';

export type JsynqBookingWindow = { start: string; end: string };
export type JsynqBookingAvailabilityDay = { day: number; windows: JsynqBookingWindow[] };

export type JsynqBookingFormField = {
  _id?: string;
  type: 'short-text' | 'paragraph' | 'email' | 'number' | 'date' | 'dropdown' | 'checkbox' | 'url' | 'phone' | 'products';
  label: string;
  required?: boolean;
  order: number;
  options?: Array<{ id: string; label: string }>;
  isDefault?: boolean;
  role?: string;
};

/** A booking page as `GET /api/booking-pages` returns it, and the body of `POST` / `PUT` (`createBookingPageSchema`). */
export type JsynqBookingPage = {
  _id?: string;
  token?: string;
  owner?: string;
  title: string;
  eventTitleTemplate?: string | null;
  description?: string | null;
  avatarUrl?: string | null;
  displayMode?: 'compact' | 'full';
  timeFormat?: '12h' | '24h';
  durationMinutes: number;
  /** IANA zone of the page's hours. */
  timezone: string;
  availability: JsynqBookingAvailabilityDay[];
  scheduleWindow: { mode: 'now' | 'range'; start?: string; end?: string };
  maxAdvance: { value: number; unit: 'minutes' | 'hours' | 'days' | 'months' | 'years' };
  bufferMinutes?: number;
  maxBookingsPerDay?: number | null;
  guestsCanInviteOthers?: boolean;
  locationType: JsynqBookingLocationType;
  /** Required for `in-person`: the address, or an `https://` link for "own link". */
  locationAddress?: string | null;
  calendarChoice?: 'internal' | 'google';
  calendarOwnerId?: string | null;
  availabilityMemberIds?: string[];
  calendarBookId?: string | null;
  visibility?: 'personal' | 'workspace';
  fields?: JsynqBookingFormField[];
  crmIntegration?: { enabled: boolean; projectId?: string | null; boardId?: string | null; columnId?: string | null };
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

/** `POST /api/public/booking-pages/:token/book` (`createBookingSchema`). */
export type JsynqBookInput = {
  startTime: string;
  title?: string;
  visitorTimeZone: string;
  answers: Array<{ fieldId: string; value: string | number | boolean | string[] }>;
  /** Honeypot: must stay empty. */
  website?: string;
};

export type JsynqBooking = {
  _id: string;
  bookingPage?: string;
  workspace?: string;
  /** The meeting the booking created. */
  meeting: string | JsynqMeeting;
  /** The CRM card the booking created, when the page has the funnel on. */
  card?: string | { _id: string } | null;
  startTime: string;
  endTime: string;
  visitorTimeZone: string;
  answers?: Array<{ fieldId: string; label?: string; type?: string; value: unknown }>;
  visitorEmail?: string;
  visitorName?: string;
  status?: string;
};

export type JsynqPublicBookingPage = Omit<JsynqBookingPage, 'owner' | 'availability'> & { token: string };

export type JsynqPublicSlots = { slots: Array<{ start: string; end: string }>; timezone: string; unavailable: 'inactive' | 'expired' | null };

/** `calendarAccess` of an agent (`IAgentCalendarAccess`). */
export type JsynqCalendarAccess = {
  enabled?: boolean;
  canListMeetings?: boolean;
  canScheduleMeetings?: boolean;
  calendarBookId?: string | null;
  mode?: 'bookingPage' | 'person';
  bookingPageId?: string | null;
  noSlot?: 'human' | 'task';
  visibility?: 'busy' | 'contact' | 'all';
};
