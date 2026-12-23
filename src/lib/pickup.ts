import {
  CLOSED_DAYS,
  LAST_ORDER_MINUTES_BEFORE_CLOSE,
  OPEN_HOURS,
  PICKUP_HORIZON_DAYS,
  type DayKey,
} from '../config/hours';
import { formatClockTime } from './format';
import {
  addDaysToYmd,
  formatMinutesClock,
  formatYmdMonthDay,
  getZonedParts,
  parseTimeToMinutes,
  zonedDateTimeToUtc,
} from './time';

export interface PickupSlot {
  id: string;
  /** ISO timestamp sent to submitOrder. */
  iso: string;
  isAsap: boolean;
  /** "ASAP" or the slot clock time, e.g. "5:15 PM". */
  label: string;
  /** Secondary description, e.g. "Ready in about 20 minutes". */
  detail: string;
  /** "Today", "Tomorrow", or a short date/weekday. */
  dayLabel: string;
}

export interface PickupOptions {
  /** True when the kitchen is currently accepting pickup orders. */
  isOpenNow: boolean;
  /**
   * When closed, e.g. "Opens at 11:30 AM" (time in America/New_York).
   * Null while open.
   */
  closedMessage: string | null;
  /** Which day the next available order slots belong to when closed. */
  nextOpenDayLabel: string | null;
  /** Null when ASAP is not available (closed or too close to last order). */
  asap: PickupSlot | null;
  /** 15-minute pickup slots within open hours, across the next open days. */
  slots: PickupSlot[];
}

const DAY_KEYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const SLOT_INTERVAL_MINUTES = 15;
const ASAP_MINUTES = 20;
const MIN_SCHEDULE_MINUTES = 30;
const MAX_SLOTS = 40;

interface DayWindow {
  openMin: number;
  closeMin: number;
  lastOrderMin: number;
}

function scheduleForWeekday(weekday: number): DayWindow | null {
  const dayKey = DAY_KEYS[weekday];
  if (!dayKey) return null;
  if (CLOSED_DAYS.includes(dayKey)) return null;
  const hours = OPEN_HOURS[dayKey];
  if (!hours) return null;
  const openMin = parseTimeToMinutes(hours.open);
  const closeMin = parseTimeToMinutes(hours.close);
  if (openMin === null || closeMin === null || closeMin <= openMin) return null;
  return {
    openMin,
    closeMin,
    lastOrderMin: Math.max(openMin, closeMin - LAST_ORDER_MINUTES_BEFORE_CLOSE),
  };
}

function weekdayOfYmd(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function dayLabelFor(
  year: number,
  month: number,
  day: number,
  today: { year: number; month: number; day: number },
): string {
  const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
  const targetUtc = Date.UTC(year, month - 1, day);
  const delta = Math.round((targetUtc - todayUtc) / 86_400_000);
  if (delta === 0) return 'Today';
  if (delta === 1) return 'Tomorrow';
  return formatYmdMonthDay(year, month, day);
}

function makeSlot(
  date: Date,
  dayLabel: string,
  isAsap = false,
): PickupSlot {
  return {
    id: isAsap ? 'asap' : `slot-${date.getTime()}`,
    iso: date.toISOString(),
    isAsap,
    label: isAsap ? 'ASAP' : formatClockTime(date),
    detail: isAsap ? `Ready in about ${ASAP_MINUTES} minutes` : `Pickup at ${formatClockTime(date)}`,
    dayLabel,
  };
}

/**
 * Builds pickup options in America/New_York:
 * - No slots outside open hours or on closed days.
 * - The last offered time is 30 minutes before close.
 * - Outside the ordering window, returns `closedMessage` ("Opens at …") and
 *   offers the next open day's slots.
 */
export function buildPickupOptions(now = new Date()): PickupOptions {
  const nyNow = getZonedParts(now);
  const nowMinutes = nyNow.hour * 60 + nyNow.minute;
  const today = { year: nyNow.year, month: nyNow.month, day: nyNow.day };
  const todayLabel = 'Today';

  const todayWindow = scheduleForWeekday(nyNow.weekday);
  let closedNow = true;
  let opensMessage: string | null = null;
  let nextOpenDayLabel: string | null = null;
  let asap: PickupSlot | null = null;
  const slots: PickupSlot[] = [];

  if (todayWindow) {
    const openNow = nowMinutes >= todayWindow.openMin && nowMinutes <= todayWindow.lastOrderMin;
    if (openNow) {
      closedNow = false;
      const asapMinutes = nowMinutes + ASAP_MINUTES;
      if (asapMinutes >= todayWindow.openMin && asapMinutes <= todayWindow.lastOrderMin) {
        const asapDate = new Date(now.getTime() + ASAP_MINUTES * 60_000);
        asap = makeSlot(asapDate, formatClockTime(asapDate), true);
      }
      // Scheduled slots: next quarter hour at least 30 minutes out, within hours.
      const earliestMinutes = Math.max(nowMinutes + MIN_SCHEDULE_MINUTES, todayWindow.openMin);
      let slotMinutes = Math.ceil(earliestMinutes / SLOT_INTERVAL_MINUTES) * SLOT_INTERVAL_MINUTES;
      while (slotMinutes <= todayWindow.lastOrderMin && slots.length < MAX_SLOTS) {
        const date = zonedDateTimeToUtc(
          today.year,
          today.month,
          today.day,
          Math.floor(slotMinutes / 60),
          slotMinutes % 60,
        );
        slots.push(makeSlot(date, todayLabel));
        slotMinutes += SLOT_INTERVAL_MINUTES;
      }
    } else if (nowMinutes < todayWindow.openMin) {
      closedNow = true;
      opensMessage = `Opens at ${formatMinutesClock(todayWindow.openMin)}`;
      nextOpenDayLabel = todayLabel;
      // Offer today's opening-time slots when we open later today.
      let slotMinutes =
        Math.ceil(todayWindow.openMin / SLOT_INTERVAL_MINUTES) * SLOT_INTERVAL_MINUTES;
      while (slotMinutes <= todayWindow.lastOrderMin && slots.length < MAX_SLOTS) {
        const date = zonedDateTimeToUtc(
          today.year,
          today.month,
          today.day,
          Math.floor(slotMinutes / 60),
          slotMinutes % 60,
        );
        slots.push(makeSlot(date, todayLabel));
        slotMinutes += SLOT_INTERVAL_MINUTES;
      }
    }
  }

  // Add subsequent open days (or the next open day when currently closed).
  for (let offset = 1; offset <= PICKUP_HORIZON_DAYS && slots.length < MAX_SLOTS; offset += 1) {
    const ymd = addDaysToYmd(today.year, today.month, today.day, offset);
    const window = scheduleForWeekday(weekdayOfYmd(ymd.year, ymd.month, ymd.day));
    if (!window) continue;
    const label = dayLabelFor(ymd.year, ymd.month, ymd.day, today);
    if (closedNow && !opensMessage) {
      opensMessage = `Opens at ${formatMinutesClock(window.openMin)}`;
      nextOpenDayLabel = label;
    }
    // When closed and today wasn't openable, make sure we lead with the next open day.
    let slotMinutes = Math.ceil(window.openMin / SLOT_INTERVAL_MINUTES) * SLOT_INTERVAL_MINUTES;
    while (slotMinutes <= window.lastOrderMin && slots.length < MAX_SLOTS) {
      const date = zonedDateTimeToUtc(
        ymd.year,
        ymd.month,
        ymd.day,
        Math.floor(slotMinutes / 60),
        slotMinutes % 60,
      );
      slots.push(makeSlot(date, label));
      slotMinutes += SLOT_INTERVAL_MINUTES;
    }
  }

  if (closedNow) {
    asap = null;
    if (!opensMessage) {
      opensMessage = 'Opens soon';
    }
  }

  return {
    isOpenNow: !closedNow,
    closedMessage: closedNow ? opensMessage : null,
    nextOpenDayLabel: closedNow ? nextOpenDayLabel : null,
    asap,
    slots,
  };
}

export interface PickupValidation {
  ok: boolean;
  message?: string;
}

/**
 * Validates a pickup ISO timestamp against the configured hours in
 * America/New_York plus the "last order 30 minutes before close" rule.
 * Called by `submitOrder` in the mock API and mirrors the server-side check.
 */
export function validatePickupTime(iso: string, now = new Date()): PickupValidation {
  const pickup = new Date(iso);
  if (Number.isNaN(pickup.getTime())) {
    return { ok: false, message: 'Choose a valid pickup time.' };
  }
  if (pickup.getTime() < now.getTime() - 60_000) {
    return { ok: false, message: 'That pickup time has passed. Choose a new time.' };
  }
  if (pickup.getTime() > now.getTime() + PICKUP_HORIZON_DAYS * 24 * 60 * 60 * 1000) {
    return { ok: false, message: 'Pickup times can be scheduled up to 7 days ahead.' };
  }

  const parts = getZonedParts(pickup);
  const window = scheduleForWeekday(parts.weekday);
  if (!window) {
    return { ok: false, message: 'The kitchen is closed that day. Choose another pickup time.' };
  }
  const pickupMinutes = parts.hour * 60 + parts.minute;
  if (pickupMinutes < window.openMin) {
    return {
      ok: false,
      message: `Pickup starts at ${formatMinutesClock(window.openMin)}. Choose a time during open hours.`,
    };
  }
  if (pickupMinutes > window.lastOrderMin) {
    return {
      ok: false,
      message: `The last pickup time is ${formatMinutesClock(window.lastOrderMin)}, 30 minutes before close.`,
    };
  }
  return { ok: true };
}
