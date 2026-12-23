/**
 * Promo code rules.
 *
 * Each deal's day/time window is evaluated in America/New_York. The discount
 * math and required-item checks live in `src/lib/promos.ts`, and the mock API
 * enforces the same rules on quote and submit. A real backend must enforce
 * these server-side too.
 */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday

export interface PromoRule {
  code: string;
  offerId: string;
  /** ISO timestamp; the code stops working at this instant. */
  expiresAt: string;
  /** Days of the week (America/New_York) the deal is valid. */
  validDays: DayOfWeek[];
  /** Optional inclusive start time "HH:MM" in America/New_York. */
  startTime?: string;
  /** Optional exclusive end time "HH:MM" in America/New_York. */
  endTime?: string;
  /** Human phrasing for errors: "Sunday through Thursday", "weekdays". */
  daySummary: string;
  /** Human phrasing for time errors: "until 3 PM". */
  timeSummary?: string;
}

export const PROMOS: Record<string, PromoRule> = {
  PIZZA15: {
    code: 'PIZZA15',
    offerId: 'pizza-night',
    expiresAt: '2027-03-31T23:59:59.000Z',
    validDays: [0, 1, 2, 3, 4],
    daySummary: 'Sunday through Thursday',
  },
  LUNCH16: {
    code: 'LUNCH16',
    offerId: 'chowder-lunch',
    expiresAt: '2027-02-28T23:59:59.000Z',
    validDays: [1, 2, 3, 4, 5],
    startTime: '00:00',
    endTime: '15:00',
    daySummary: 'weekdays',
    timeSummary: 'until 3 PM',
  },
  SWEETSKILLET: {
    code: 'SWEETSKILLET',
    offerId: 'sweet-finish',
    expiresAt: '2027-04-30T23:59:59.000Z',
    validDays: [0, 1, 2, 3, 4],
    daySummary: 'Sunday through Thursday',
  },
};

export function findPromoRule(code: string): PromoRule | null {
  return PROMOS[code.trim().toUpperCase()] ?? null;
}
