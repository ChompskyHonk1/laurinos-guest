import { formatClockTime } from './format';

export interface PickupSlot {
  id: string;
  /** ISO timestamp sent to submitOrder. */
  iso: string;
  isAsap: boolean;
  /** "ASAP" or the slot clock time, e.g. "5:15 PM". */
  label: string;
  /** Secondary description, e.g. "Ready in about 20 minutes". */
  detail: string;
  /** "Today", "Tomorrow", or "Mar 4". */
  dayLabel: string;
}

export interface PickupOptions {
  asap: PickupSlot;
  slots: PickupSlot[];
}

const SLOT_COUNT = 8;
const SLOT_INTERVAL_MINUTES = 15;
const ASAP_MINUTES = 20;
const MIN_SCHEDULE_MINUTES = 30;

function dayLabelFor(date: Date, now: Date): string {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const delta = Math.round((target - today) / 86_400_000);
  if (delta === 0) return 'Today';
  if (delta === 1) return 'Tomorrow';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
}

/**
 * Builds the ASAP option and eight 15-minute pickup slots for checkout.
 * ASAP is 20 minutes from now; scheduled slots begin on the next quarter hour
 * that is at least 30 minutes out.
 */
export function buildPickupOptions(now = new Date()): PickupOptions {
  const asapDate = new Date(now.getTime() + ASAP_MINUTES * 60_000);
  const asap: PickupSlot = {
    id: 'asap',
    iso: asapDate.toISOString(),
    isAsap: true,
    label: 'ASAP',
    detail: `Ready in about ${ASAP_MINUTES} minutes`,
    dayLabel: formatClockTime(asapDate),
  };

  const earliest = new Date(now.getTime() + MIN_SCHEDULE_MINUTES * 60_000);
  const slotStart = new Date(earliest);
  slotStart.setSeconds(0, 0);
  const remainder = slotStart.getMinutes() % SLOT_INTERVAL_MINUTES;
  if (remainder !== 0) {
    slotStart.setMinutes(slotStart.getMinutes() + (SLOT_INTERVAL_MINUTES - remainder));
  }

  const slots: PickupSlot[] = Array.from({ length: SLOT_COUNT }, (_, index) => {
    const date = new Date(slotStart.getTime() + index * SLOT_INTERVAL_MINUTES * 60_000);
    return {
      id: `slot-${date.getTime()}`,
      iso: date.toISOString(),
      isAsap: false,
      label: formatClockTime(date),
      detail: `Pickup at ${formatClockTime(date)}`,
      dayLabel: dayLabelFor(date, now),
    };
  });

  return { asap, slots };
}
