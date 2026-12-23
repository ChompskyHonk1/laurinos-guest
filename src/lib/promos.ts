import { findPromoRule, type DayOfWeek } from '../config/promos';
import { getZonedParts, parseTimeToMinutes } from './time';
import type { OrderLine } from './api';

export interface PromoEvaluationContext {
  /** Item lookup for category-aware rules. */
  getItem: (itemId: string) => { id: string; categoryId: string; name: string } | undefined;
}

export interface PromoEvaluation {
  ok: true;
  code: string;
  discount: number;
  label: string;
}

export interface PromoFailure {
  ok: false;
  message: string;
}

export type PromoResult = PromoEvaluation | PromoFailure;

function isPizzaItem(ctx: PromoEvaluationContext, itemId: string): boolean {
  return ctx.getItem(itemId)?.categoryId === 'pizzas';
}

function isLargePizza(line: OrderLine, ctx: PromoEvaluationContext): boolean {
  if (!isPizzaItem(ctx, line.itemId)) return false;
  if (line.pizza) return line.pizza.size === 'large';
  // Legacy order lines without pizza metadata: look for a Large modifier.
  return line.modifiers.some((modifier) => modifier.name.trim().toLowerCase() === 'large');
}

function isCupChowder(line: OrderLine): boolean {
  if (line.itemId !== 'homemade-clam-chowder') return false;
  return line.modifiers.some(
    (modifier) => modifier.id === 'chowder-cup' || modifier.name.trim().toLowerCase() === 'cup',
  );
}

function isSandwich(line: OrderLine, ctx: PromoEvaluationContext): boolean {
  const category = ctx.getItem(line.itemId)?.categoryId;
  return category === 'handhelds' || category === 'sandwiches-more';
}

function isEntree(line: OrderLine, ctx: PromoEvaluationContext): boolean {
  return ctx.getItem(line.itemId)?.categoryId === 'entrees';
}

/**
 * Evaluates a promo code against the cart and the current America/New_York
 * day/time. Returns either a discount in cents or a clear rule failure.
 */
export function evaluatePromo(
  rawCode: string,
  lines: OrderLine[],
  ctx: PromoEvaluationContext,
  now = new Date(),
): PromoResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { ok: false, message: 'Enter a promo code.' };

  const rule = findPromoRule(code);
  if (!rule) return { ok: false, message: `"${rawCode.trim()}" isn't a valid promo code.` };

  if (now.getTime() > new Date(rule.expiresAt).getTime()) {
    return { ok: false, message: `${rule.code} has expired.` };
  }

  const ny = getZonedParts(now);
  if (!rule.validDays.includes(ny.weekday as DayOfWeek)) {
    return { ok: false, message: `${rule.code} is valid ${rule.daySummary}.` };
  }

  const minutes = ny.hour * 60 + ny.minute;
  if (rule.startTime) {
    const start = parseTimeToMinutes(rule.startTime);
    if (start !== null && minutes < start) {
      return { ok: false, message: `${rule.code} is valid ${rule.daySummary} ${rule.timeSummary ?? ''}.`.trim() };
    }
  }
  if (rule.endTime) {
    const end = parseTimeToMinutes(rule.endTime);
    if (end !== null && minutes >= end) {
      return { ok: false, message: `${rule.code} is valid ${rule.daySummary} ${rule.timeSummary ?? ''}.`.trim() };
    }
  }

  if (rule.code === 'PIZZA15') {
    const largePizzas = lines.filter((line) => isLargePizza(line, ctx));
    if (largePizzas.length === 0) {
      return { ok: false, message: 'PIZZA15 requires at least one large pizza.' };
    }
    const discountedBase = largePizzas.reduce((sum, line) => sum + line.lineTotal, 0);
    const discount = Math.round(discountedBase * 0.15);
    return {
      ok: true,
      code: rule.code,
      discount,
      label: 'PIZZA15 — 15% off large pizzas',
    };
  }

  if (rule.code === 'LUNCH16') {
    const chowder = lines.find(isCupChowder);
    const sandwiches = lines
      .filter((line) => isSandwich(line, ctx))
      .sort((a, b) => a.unitPrice - b.unitPrice);
    if (!chowder || sandwiches.length === 0) {
      return {
        ok: false,
        message: 'LUNCH16 requires a cup of clam chowder and a sandwich.',
      };
    }
    const comboNow = chowder.unitPrice + sandwiches[0].unitPrice;
    const discount = Math.max(0, comboNow - 1600);
    if (discount === 0) {
      return { ok: false, message: 'LUNCH16: this combo is already $16 or less.' };
    }
    return {
      ok: true,
      code: rule.code,
      discount,
      label: 'LUNCH16 — chowder cup + sandwich combo for $16',
    };
  }

  if (rule.code === 'SWEETSKILLET') {
    const entreeCount = lines
      .filter((line) => isEntree(line, ctx))
      .reduce((sum, line) => sum + line.quantity, 0);
    if (entreeCount < 2) {
      return { ok: false, message: 'SWEETSKILLET requires two entrees.' };
    }
    const cookies = lines.filter((line) => line.itemId === 'cookie-skillet');
    if (cookies.length === 0) {
      return {
        ok: false,
        message: 'Add a Cookie Skillet to your order to use SWEETSKILLET.',
      };
    }
    const cookiePrice = Math.min(...cookies.map((line) => line.unitPrice));
    return {
      ok: true,
      code: rule.code,
      discount: cookiePrice,
      label: 'SWEETSKILLET — free Cookie Skillet',
    };
  }

  return { ok: false, message: 'That promo code is not available right now.' };
}

/** Birthday reward discounts one dessert (the highest-priced dessert unit in the cart). */
export function evaluateBirthdayDessertDiscount(
  lines: OrderLine[],
  ctx: PromoEvaluationContext,
): { ok: true; discount: number; label: string } | PromoFailure {
  const desserts = lines.filter((line) => ctx.getItem(line.itemId)?.categoryId === 'desserts');
  if (desserts.length === 0) {
    return {
      ok: false,
      message: 'Add any dessert to your order to use your birthday reward.',
    };
  }
  const discount = Math.max(...desserts.map((line) => line.unitPrice));
  return {
    ok: true,
    discount,
    label: 'Birthday reward — free dessert',
  };
}
