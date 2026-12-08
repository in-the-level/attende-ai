import {
  meetingLocationFromJsynq,
  meetingLocationToJsynq,
  pageLocationFromJsynq,
  pageLocationToJsynq,
  parseLocation,
  type CalendarLocation,
} from '../../modules/calendar/location';

const kinds: CalendarLocation[] = [
  { kind: 'in_person', address: 'Rua A, 10, Lisboa' },
  { kind: 'jsynq_video' },
  { kind: 'link', url: 'https://meet.example.com/x' },
];

describe('calendar location', () => {
  it('location helpers round-trip each kind', () => {
    for (const l of kinds) {
      expect(pageLocationFromJsynq(pageLocationToJsynq(l))).toEqual(l);
    }
    for (const l of kinds) {
      const m = meetingLocationToJsynq(l);
      expect(meetingLocationFromJsynq({ location: m.location, room: m.createVideoRoom ? { id: 'r' } : undefined })).toEqual(l);
    }
    expect(pageLocationToJsynq(kinds[1]!)).toEqual({ locationType: 'jsynq-video' });
    expect(meetingLocationToJsynq(kinds[2]!)).toEqual({ location: 'https://meet.example.com/x', createVideoRoom: false });
    expect(meetingLocationFromJsynq({})).toBeNull();
  });

  it('location helpers reject http and >500', () => {
    const code = (input: unknown) => {
      try {
        parseLocation(input);
      } catch (e) {
        const err = e as { reference?: string; status?: number; details?: { code?: string } };
        expect(err.status).toBe(400);
        expect(err.details?.code).toBe(err.reference);
        return err.reference;
      }
      return undefined;
    };
    expect(code({ kind: 'link', url: 'http://x.com' })).toBe('LOCATION_INVALID');
    expect(code({ kind: 'link', url: 'https://x.com/' + 'a'.repeat(500) })).toBe('LOCATION_INVALID');
    expect(code({ kind: 'in_person', address: '' })).toBe('LOCATION_INVALID');
    expect(code({ kind: 'in_person', address: 'a'.repeat(501) })).toBe('LOCATION_INVALID');
    expect(code({ kind: 'nope' })).toBe('LOCATION_INVALID');
    expect(parseLocation({ kind: 'link', url: 'https://ok.com' })).toEqual({ kind: 'link', url: 'https://ok.com' });
  });

  it('https address reads back as link', () => {
    expect(pageLocationFromJsynq({ locationType: 'in-person', locationAddress: 'https://zoom.us/j/1' })).toEqual({
      kind: 'link',
      url: 'https://zoom.us/j/1',
    });
  });

  it('in-person address with text reads back as in_person', () => {
    expect(pageLocationFromJsynq({ locationType: 'in-person', locationAddress: 'https://x.com meet me at door' })).toEqual({
      kind: 'in_person',
      address: 'https://x.com meet me at door',
    });
  });
});
