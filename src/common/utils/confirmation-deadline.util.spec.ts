import { confirmationDeadline } from './confirmation-deadline.util';

const DEFAULT_DAYS = [1, 2, 3, 4, 5, 6];

function deadline(
  from: string,
  scheduledStart: string,
  overrides: Partial<{
    timezone: string;
    workingHoursStart: string;
    workingHoursEnd: string;
    workingDays: number[];
  }> = {},
): Date | null {
  return confirmationDeadline({
    from: new Date(from),
    scheduledStart: new Date(scheduledStart),
    timezone: overrides.timezone ?? 'Europe/Kyiv',
    workingHoursStart: overrides.workingHoursStart ?? '08:00',
    workingHoursEnd: overrides.workingHoursEnd ?? '20:00',
    workingDays: overrides.workingDays ?? DEFAULT_DAYS,
  });
}

describe('confirmationDeadline', () => {
  it.each([
    [
      'within working hours',
      '2027-01-11T10:00:00Z',
      '2027-01-11T14:00:00Z',
      '2027-01-11T10:30:00.000Z',
    ],
    [
      'at night',
      '2027-01-11T20:00:00Z',
      '2027-01-12T10:00:00Z',
      '2027-01-12T06:30:00.000Z',
    ],
    [
      'before opening',
      '2027-01-12T03:00:00Z',
      '2027-01-12T10:00:00Z',
      '2027-01-12T06:30:00.000Z',
    ],
    [
      '10 minutes before closing',
      '2027-01-11T17:50:00Z',
      '2027-01-12T10:00:00Z',
      '2027-01-12T06:20:00.000Z',
    ],
    [
      'exactly 30 minutes before closing',
      '2027-01-11T17:30:00Z',
      '2027-01-12T10:00:00Z',
      '2027-01-11T18:00:00.000Z',
    ],
    [
      'Saturday evening, Sunday is a day off',
      '2027-01-16T17:50:00Z',
      '2027-01-18T10:00:00Z',
      '2027-01-18T06:20:00.000Z',
    ],
    [
      'booked on Sunday',
      '2027-01-17T10:00:00Z',
      '2027-01-18T10:00:00Z',
      '2027-01-18T06:30:00.000Z',
    ],
    [
      'closing at 24:00',
      '2027-01-11T21:45:00Z',
      '2027-01-12T10:00:00Z',
      '2027-01-12T06:15:00.000Z',
      { workingHoursEnd: '24:00' },
    ],
    [
      '08:00-08:20 window',
      '2027-01-11T06:00:00Z',
      '2027-01-14T10:00:00Z',
      '2027-01-12T06:10:00.000Z',
      { workingHoursEnd: '08:20' },
    ],
  ] as const)('%s', (_label, from, scheduledStart, expectedIso, extra = {}) => {
    const result = deadline(from, scheduledStart, extra);
    expect(result?.toISOString()).toBe(expectedIso);
  });

  it('America/New_York, still daytime there', () => {
    const result = deadline('2027-01-11T20:00:00Z', '2027-01-12T18:00:00Z', {
      timezone: 'America/New_York',
    });
    expect(result?.toISOString()).toBe('2027-01-11T20:30:00.000Z');
  });

  it('DST change, days [0..6]', () => {
    const result = deadline('2027-03-27T17:50:00Z', '2027-03-28T10:00:00Z', {
      workingDays: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(result?.toISOString()).toBe('2027-03-28T05:20:00.000Z');
  });

  it.each([
    [
      'booking starts at opening',
      '2027-01-11T20:00:00Z',
      '2027-01-12T06:00:00Z',
    ],
    ['deadline equals start', '2027-01-11T20:00:00Z', '2027-01-12T06:30:00Z'],
    ['booking in 20 minutes', '2027-01-11T10:00:00Z', '2027-01-11T10:20:00Z'],
  ])('%s → null', (_label, from, scheduledStart) => {
    expect(deadline(from, scheduledStart)).toBeNull();
  });

  it('hours 20:00-08:00 → null', () => {
    expect(
      deadline('2027-01-11T10:00:00Z', '2027-01-11T14:00:00Z', {
        workingHoursStart: '20:00',
        workingHoursEnd: '08:00',
      }),
    ).toBeNull();
  });

  it('start 99:99 → null', () => {
    expect(
      deadline('2027-01-11T10:00:00Z', '2027-01-11T14:00:00Z', {
        workingHoursStart: '99:99',
      }),
    ).toBeNull();
  });

  it('no working days → null', () => {
    expect(
      deadline('2027-01-11T10:00:00Z', '2027-01-11T14:00:00Z', {
        workingDays: [],
      }),
    ).toBeNull();
  });
});
