import type { Cart, Item, ModifierGroup, Order, OrderLine, OrderQuote } from './api';
import { formatPrice } from './format';
import { formatPizzaLineSummary } from './pizza';

export function isMarketPrice(item: Item): boolean {
  return item.price === null;
}

export function isItemOrderable(item: Item): boolean {
  return item.available && item.price !== null;
}

/** Base price plus any selected modifier deltas. Returns null for market-price items. */
export function getUnitPrice(
  item: Item,
  groups: ModifierGroup[],
  selectedModifierIds: Iterable<string>,
): number | null {
  if (item.price === null) return null;
  const selected = new Set(selectedModifierIds);
  let unit = item.price;
  for (const group of groups) {
    for (const modifier of group.modifiers) {
      if (selected.has(modifier.id)) unit += modifier.price;
    }
  }
  return unit;
}

/**
 * Lowest and highest price shown on menu cards, derived from the base price and
 * any required single-choice modifier group (sizes, styles, proteins).
 */
export function getPriceRange(
  item: Item,
  groups: ModifierGroup[],
): { min: number; max: number; hasRange: boolean } | null {
  if (item.price === null) return null;
  let min = item.price;
  let max = item.price;
  for (const group of groups) {
    if (group.minRequired === 0 || group.modifiers.length === 0) continue;
    const prices = group.modifiers.map((modifier) => modifier.price).sort((a, b) => a - b);
    const allowed = Math.max(1, Math.min(group.maxAllowed, group.minRequired));
    if (group.minRequired >= group.maxAllowed) {
      min += prices.slice(0, allowed).reduce((sum, price) => sum + price, 0);
      max += prices.slice(-allowed).reduce((sum, price) => sum + price, 0);
    } else {
      const lowest = prices[0];
      if (lowest < 0) min += lowest * group.minRequired;
      const highest = prices[prices.length - 1];
      if (highest > 0) max += highest * Math.max(group.maxAllowed, group.minRequired);
    }
  }
  return { min, max, hasRange: min !== max };
}

/** "$16", "$9 / $11", or "Market price". */
export function formatItemPrice(item: Item, groups: ModifierGroup[]): string {
  const range = getPriceRange(item, groups);
  if (!range) return 'Market price';
  if (!range.hasRange) return formatPrice(range.min);
  return `${formatPrice(range.min)} / ${formatPrice(range.max)}`;
}

export function getSelectedCount(group: ModifierGroup, selectedModifierIds: Iterable<string>): number {
  const selected = new Set(selectedModifierIds);
  return group.modifiers.reduce((count, modifier) => count + (selected.has(modifier.id) ? 1 : 0), 0);
}

export function isGroupSatisfied(group: ModifierGroup, selectedModifierIds: Iterable<string>): boolean {
  const count = getSelectedCount(group, selectedModifierIds);
  return count >= group.minRequired && count <= group.maxAllowed;
}

export function describeGroupRule(group: ModifierGroup): string {
  if (group.minRequired > 0) {
    if (group.minRequired === group.maxAllowed && group.minRequired === 1) return 'Required · Choose 1';
    if (group.minRequired === group.maxAllowed) return `Required · Choose ${group.minRequired}`;
    return `Required · Choose ${group.minRequired}–${group.maxAllowed}`;
  }
  if (group.maxAllowed === 1) return 'Optional · Choose up to 1';
  return `Optional · Choose up to ${group.maxAllowed}`;
}

/** Converts displayed cart lines to the minimal request shape expected by api.ts. */
export function toCartRequest(lines: OrderLine[]): Cart {
  return {
    items: lines.map((line) => ({
      itemId: line.itemId,
      quantity: line.quantity,
      modifierIds: line.pizza
        ? line.modifiers
            .filter(
              (modifier) =>
                modifier.id !== 'pizza-extra-cheese' && modifier.id !== 'pizza-gluten-free',
            )
            .map((modifier) => modifier.id)
        : line.modifiers.map((modifier) => modifier.id),
      ...(line.specialInstructions ? { specialInstructions: line.specialInstructions } : {}),
      ...(line.pizza ? { pizza: line.pizza } : {}),
    })),
  };
}

export function lineSummary(line: OrderLine): string {
  if (line.pizza) return formatPizzaLineSummary(line.pizza);
  return line.modifiers.map((modifier) => modifier.name).join(' · ');
}

export function orderItemCount(order: Pick<Order, 'items'>): number {
  return order.items.reduce((sum, line) => sum + line.quantity, 0);
}

export function findQuoteIssue(
  item: Item,
  groups: ModifierGroup[],
  selectedModifierIds: Iterable<string>,
): string | null {
  if (!item.available) return 'This item is currently unavailable.';
  if (item.price === null) return 'Market price — call to order.';
  const selected = [...selectedModifierIds];
  for (const group of groups) {
    const count = getSelectedCount(group, selected);
    if (count < group.minRequired) {
      return `Choose ${group.minRequired === 1 ? 'an option' : `at least ${group.minRequired}`} for ${group.name}.`;
    }
    if (count > group.maxAllowed) {
      return `Choose up to ${group.maxAllowed} for ${group.name}.`;
    }
  }
  return null;
}

/** Helper for local cart display: subtotal from stored lines. */
export function localSubtotal(quote: Pick<OrderQuote, 'lines'>): number {
  return quote.lines.reduce((sum, line) => sum + line.lineTotal, 0);
}
