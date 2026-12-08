import { z } from 'zod';
import { codedError } from '../../lib/errors';
import { CALENDAR_ERROR_CODES } from './types';

export type CalendarLocation =
  | { kind: 'in_person'; address: string }
  | { kind: 'jsynq_video' }
  | { kind: 'link'; url: string };

type PageLoc = { locationType: 'in-person' | 'jsynq-video'; locationAddress?: string | null };

export const pageLocationToJsynq = (l: CalendarLocation): { locationType: 'in-person' | 'jsynq-video'; locationAddress?: string } => {
  if (l.kind === 'jsynq_video') return { locationType: 'jsynq-video' };
  return { locationType: 'in-person', locationAddress: l.kind === 'link' ? l.url : l.address };
};

const isHttpsLink = (s: string) => /^https:\/\/\S+$/.test(s);

export const pageLocationFromJsynq = (p: PageLoc | { locationType: string; locationAddress?: string | null }): CalendarLocation => {
  if (p.locationType === 'jsynq-video') return { kind: 'jsynq_video' };
  const address = (p.locationAddress ?? '').trim();
  if (isHttpsLink(address)) return { kind: 'link', url: address };
  return { kind: 'in_person', address };
};

export const meetingLocationToJsynq = (l: CalendarLocation): { location?: string; createVideoRoom: boolean } => {
  if (l.kind === 'jsynq_video') return { createVideoRoom: true };
  return { location: l.kind === 'link' ? l.url : l.address, createVideoRoom: false };
};

export const meetingLocationFromJsynq = (m: { location?: string | null; room?: unknown }): CalendarLocation | null => {
  if (m.room) return { kind: 'jsynq_video' };
  const loc = (m.location ?? '').trim();
  if (!loc) return null;
  return isHttpsLink(loc) ? { kind: 'link', url: loc } : { kind: 'in_person', address: loc };
};

const locationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('in_person'), address: z.string().trim().min(1).max(500) }),
  z.object({ kind: z.literal('jsynq_video') }),
  z.object({ kind: z.literal('link'), url: z.string().trim().max(500).refine(isHttpsLink) }),
]);

export const parseLocation = (input: unknown): CalendarLocation => {
  const r = locationSchema.safeParse(input);
  if (!r.success) {
    throw codedError(
      400,
      CALENDAR_ERROR_CODES.LOCATION_INVALID,
      'Location is not valid: use an address, JSYNQ video, or an https link up to 500 characters'
    );
  }
  return r.data;
};
