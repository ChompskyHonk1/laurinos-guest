import { TIME_ZONE } from '../config/hours';
import { getZonedParts } from './time';

/** Formats cents for prices on cards/menus: whole dollars drop ".00". */
export function formatPrice(cents: number): string {
  const value = cents / 100;
  return Number.isInteger(value) ? `$${value.toFixed(0)}` : `$${value.toFixed(2)}`;
}

/** Formats cents for totals and receipts, always with two decimals. */
export function formatMoney(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Always renders in America/New_York, regardless of the device timezone. */
export function formatClockTime(date: Date | string): string {
  const value = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  }).format(value);
}

function ymdUtc(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

/** "Today at 4:35 PM", "Tomorrow at 12:15 PM", or "Mar 4 at 5:00 PM" in NY time. */
export function formatPickupTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const target = getZonedParts(date);
  const current = getZonedParts(now);
  const dayDelta = Math.round(
    (ymdUtc(target.year, target.month, target.day) -
      ymdUtc(current.year, current.month, current.day)) /
      86_400_000,
  );
  const time = formatClockTime(date);
  if (dayDelta === 0) return `Today at ${time}`;
  if (dayDelta === 1) return `Tomorrow at ${time}`;
  const dayLabel = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: TIME_ZONE,
  }).format(date);
  return `${dayLabel} at ${time}`;
}

export function formatOrderDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: TIME_ZONE,
  }).format(new Date(iso));
}

export function formatExpiry(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: TIME_ZONE,
  }).format(new Date(iso));
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

/** Parses a user-entered dollar amount like "4.50" into cents. Returns null if invalid. */
export function parseDollarsToCents(input: string): number | null {
  const cleaned = input.trim().replace(/^\$/, '');
  if (cleaned === '') return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}

export function toTitleCase(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : word))
    .join(' ');
}

export function getGreeting(date = new Date()): string {
  const hour = getZonedParts(date).hour;
  if (hour < 11) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Normalizes birthday `YYYY-MM-DD` to "December 18" (no year shown). */
export function formatBirthday(birthday: string): string {
  if (!birthday) return '';
  const [year, month, day] = birthday.split('-').map(Number);
  if (!year || !month || !day) return birthday;
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(
    new Date(year, month - 1, day),
  );
}

export function getBirthdayMonthName(birthday: string): string {
  if (!birthday) return '';
  const [year, month] = birthday.split('-').map(Number);
  if (!year || !month) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(year, month - 1, 1));
}

export function isBirthdayMonth(birthday: string, now = new Date()): boolean {
  if (!birthday) return false;
  const [, month] = birthday.split('-').map(Number);
  return month === getZonedParts(now).month;
}
