import { fromZonedTime } from 'date-fns-tz';
import { addCalendarDays, branchCalendarDay } from './branch-day.util';

export const CONFIRMATION_TIMEOUT_MINUTES = 30;

const MINUTE_MS = 60_000;
const START_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const END_TIME = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;

interface ConfirmationDeadlineParams {
  from: Date;
  scheduledStart: Date;
  timezone: string;
  workingHoursStart: string;
  workingHoursEnd: string;
  workingDays: number[];
}

function hasWorkingTime(params: ConfirmationDeadlineParams): boolean {
  // Zero-padded HH:MM strings compare in time order.
  return (
    START_TIME.test(params.workingHoursStart) &&
    END_TIME.test(params.workingHoursEnd) &&
    params.workingHoursStart < params.workingHoursEnd &&
    params.workingDays.length > 0
  );
}

function closingTime(day: string, time: string, timezone: string): Date {
  return time === '24:00'
    ? fromZonedTime(`${addCalendarDays(day, 1)}T00:00:00`, timezone)
    : fromZonedTime(`${day}T${time}:00`, timezone);
}

/**
 * Spend the confirmation timeout only while the branch is open. Null means the
 * booking must not be auto-cancelled: it starts before staff had a full
 * timeout to confirm it, or the branch has no usable working hours.
 */
export function confirmationDeadline(
  params: ConfirmationDeadlineParams,
): Date | null {
  if (!hasWorkingTime(params)) return null;
  const { from, scheduledStart, timezone, workingDays } = params;
  let remainingMs = CONFIRMATION_TIMEOUT_MINUTES * MINUTE_MS;

  for (
    let day = branchCalendarDay(from, timezone);
    ;
    day = addCalendarDays(day, 1)
  ) {
    const opensAt = fromZonedTime(
      `${day}T${params.workingHoursStart}:00`,
      timezone,
    );
    if (opensAt >= scheduledStart) return null;
    // Days 0-6 where 0=Sunday, as in BookingSettings.workingDays.
    if (!workingDays.includes(new Date(`${day}T00:00:00Z`).getUTCDay()))
      continue;

    const closesAt = closingTime(day, params.workingHoursEnd, timezone);
    const windowStart = Math.max(opensAt.getTime(), from.getTime());
    const availableMs = closesAt.getTime() - windowStart;
    if (availableMs <= 0) continue;
    if (remainingMs <= availableMs) {
      const deadline = new Date(windowStart + remainingMs);
      return deadline < scheduledStart ? deadline : null;
    }
    remainingMs -= availableMs;
  }
}
