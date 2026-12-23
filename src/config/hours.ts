/**
 * Pickup hours and closed days — EDIT THESE VALUES.
 *
 * All times are wall-clock times in America/New_York, written in 24-hour
 * "HH:MM" format ("11:30" = 11:30 AM, "20:00" = 8:00 PM).
 *
 * PLACEHOLDER: these hours are reasonable defaults for the demo. Confirm the
 * real kitchen/pickup hours with the tavern and update them here before launch.
 * Both the pickup-time picker and the order validation in `src/lib/api.ts`
 * read from this one file.
 */
export const TIME_ZONE = 'America/New_York';

export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface DayHours {
  /** Opening time, 24-hour HH:MM, America/New_York. */
  open: string;
  /** Closing time, 24-hour HH:MM, America/New_York. */
  close: string;
}

/** Open hours for every day of the week. PLACEHOLDER — replace with real hours. */
export const OPEN_HOURS: Record<DayKey, DayHours> = {
  sun: { open: '12:00', close: '20:00' }, // PLACEHOLDER
  mon: { open: '11:30', close: '20:00' }, // PLACEHOLDER
  tue: { open: '11:30', close: '20:00' }, // PLACEHOLDER
  wed: { open: '11:30', close: '20:00' }, // PLACEHOLDER
  thu: { open: '11:30', close: '20:00' }, // PLACEHOLDER
  fri: { open: '11:30', close: '21:00' }, // PLACEHOLDER
  sat: { open: '11:30', close: '21:00' }, // PLACEHOLDER
};

/** Days the kitchen is closed all day. PLACEHOLDER — edit to match the tavern. */
export const CLOSED_DAYS: DayKey[] = ['mon'];

/** Last pickup order is accepted this many minutes before closing. */
export const LAST_ORDER_MINUTES_BEFORE_CLOSE = 30;

/** How many days ahead pickup can be scheduled (kept in sync with API validation). */
export const PICKUP_HORIZON_DAYS = 7;
