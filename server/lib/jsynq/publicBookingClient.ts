import 'server-only';
import { jsynqRequest, unwrap } from './http';
import type { JsynqBookInput, JsynqBooking, JsynqPublicBookingPage, JsynqPublicSlots } from './calendarTypes';

/**
 * JSYNQ's public booking routes (`/api/public/booking-pages/:token`): no credential, the page's token is the key.
 * Reads can be repeated, but not on 429 (the read limiter: the caller answers BOOKING_BUSY); `book` creates a meeting and sends e-mails, so it is never retried.
 */
export function publicBookingClient() {
  const base = (token: string) => `/api/public/booking-pages/${encodeURIComponent(token)}`;
  return {
    async getPage(token: string): Promise<JsynqPublicBookingPage> {
      return unwrap<JsynqPublicBookingPage>((await jsynqRequest({ method: 'GET', path: base(token), retryOn429: false })).body);
    },
    async getSlots(token: string, query: Record<string, string>): Promise<JsynqPublicSlots> {
      return unwrap<JsynqPublicSlots>((await jsynqRequest({ method: 'GET', path: `${base(token)}/slots`, query, retryOn429: false })).body);
    },
    async book(token: string, body: JsynqBookInput): Promise<JsynqBooking> {
      return unwrap<JsynqBooking>((await jsynqRequest({ method: 'POST', path: `${base(token)}/book`, body, idempotent: false })).body);
    },
  };
}

export type PublicBookingClient = ReturnType<typeof publicBookingClient>;
