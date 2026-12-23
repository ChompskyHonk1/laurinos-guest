import {
  HALF_TOPPING_SAME_PRICE,
  PIZZA_EXTRA_CHEESE_CENTS,
  PIZZA_GLUTEN_FREE_CENTS,
  PIZZA_TOPPING_MAX_PER_HALF,
  PIZZA_TOPPING_NAMES,
  PIZZA_TOPPING_PRICE_CENTS,
  PIZZA_TOPPINGS,
} from '../config/pizza';

export type PizzaSize = 'small' | 'large';
export type PizzaPlacement = 'whole' | 'left' | 'right';
export type PizzaPlacements = Record<string, PizzaPlacement>;

export interface PizzaSelection {
  size: PizzaSize;
  placements: PizzaPlacements;
  extraCheese: boolean;
  glutenFree: boolean;
}

export interface PizzaExtrasPricing {
  toppingPrice: number;
  toppingsTotal: number;
  extraCheeseTotal: number;
  glutenFreeTotal: number;
  total: number;
}

/** Size options derive from the item's size modifier group; names match Small/Large. */
export function findPizzaSizeModifier(
  groups: Array<{ modifiers: Array<{ id: string; name: string; price: number }> }>,
  size: PizzaSize,
): { id: string; name: string; price: number } | null {
  const target = size === 'small' ? 'small' : 'large';
  for (const group of groups) {
    for (const modifier of group.modifiers) {
      if (modifier.name.trim().toLowerCase() === target) return modifier;
    }
  }
  return null;
}

/** Valid topping IDs with a whole/left/right placement. */
export function normalizePizzaPlacements(value: unknown): PizzaPlacements {
  const placements: PizzaPlacements = {};
  if (!value || typeof value !== 'object') return placements;
  for (const [id, placement] of Object.entries(value as Record<string, unknown>)) {
    if (!(id in PIZZA_TOPPING_NAMES)) continue;
    if (placement === 'whole' || placement === 'left' || placement === 'right') {
      placements[id] = placement;
    }
  }
  return placements;
}

export function isPizzaSelection(value: unknown): value is PizzaSelection {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    (candidate.size === 'small' || candidate.size === 'large') &&
    typeof candidate.extraCheese === 'boolean' &&
    typeof candidate.glutenFree === 'boolean' &&
    typeof candidate.placements === 'object' &&
    candidate.placements !== null
  );
}

/** Counts toppings on each half; a whole topping counts toward both halves. */
export function countPizzaHalves(placements: PizzaPlacements): { left: number; right: number } {
  let left = 0;
  let right = 0;
  for (const placement of Object.values(placements)) {
    if (placement === 'whole') {
      left += 1;
      right += 1;
    } else if (placement === 'left') {
      left += 1;
    } else if (placement === 'right') {
      right += 1;
    }
  }
  return { left, right };
}

/** Max-per-half rule check. Returns a user-facing issue or null. */
export function pizzaPlacementIssue(placements: PizzaPlacements): string | null {
  const { left, right } = countPizzaHalves(placements);
  if (left > PIZZA_TOPPING_MAX_PER_HALF) {
    return `Left half can have at most ${PIZZA_TOPPING_MAX_PER_HALF} toppings.`;
  }
  if (right > PIZZA_TOPPING_MAX_PER_HALF) {
    return `Right half can have at most ${PIZZA_TOPPING_MAX_PER_HALF} toppings.`;
  }
  return null;
}

function toppingCharge(
  placement: PizzaPlacement,
  size: PizzaSize,
  included: Set<string>,
  toppingId: string,
): number {
  if (included.has(toppingId)) return 0;
  const full = PIZZA_TOPPING_PRICE_CENTS[size];
  if (placement === 'whole' || HALF_TOPPING_SAME_PRICE) return full;
  return Math.round(full / 2);
}

/** Extra charges for toppings, extra cheese, and gluten free (cents). */
export function computePizzaExtras(
  selection: PizzaSelection,
  includedToppings: Iterable<string> = [],
): PizzaExtrasPricing {
  const included = new Set(includedToppings);
  let toppingsTotal = 0;
  for (const [id, placement] of Object.entries(selection.placements)) {
    if (!(id in PIZZA_TOPPING_NAMES)) continue;
    toppingsTotal += toppingCharge(placement, selection.size, included, id);
  }
  const extraCheeseTotal = selection.extraCheese ? PIZZA_EXTRA_CHEESE_CENTS[selection.size] : 0;
  const glutenFreeTotal = selection.glutenFree ? PIZZA_GLUTEN_FREE_CENTS : 0;
  return {
    toppingPrice: PIZZA_TOPPING_PRICE_CENTS[selection.size],
    toppingsTotal,
    extraCheeseTotal,
    glutenFreeTotal,
    total: toppingsTotal + extraCheeseTotal + glutenFreeTotal,
  };
}

export function getDefaultPizzaPlacements(includedToppings: Iterable<string> = []): PizzaPlacements {
  const placements: PizzaPlacements = {};
  for (const id of includedToppings) {
    if (id in PIZZA_TOPPING_NAMES) placements[id] = 'whole';
  }
  return placements;
}

export function isIncludedTopping(toppingId: string, includedToppings: Iterable<string>): boolean {
  for (const id of includedToppings) {
    if (id === toppingId) return true;
  }
  return false;
}

/** Names on one half, in menu order. Empty half reads as "Cheese". */
export function toppingsForHalf(
  placements: PizzaPlacements,
  half: 'left' | 'right',
): string[] {
  const names: string[] = [];
  for (const topping of PIZZA_TOPPINGS) {
    const placement = placements[topping.id];
    if (placement === 'whole' || placement === half) names.push(topping.name);
  }
  return names;
}

/** "Left: Pepperoni, Onions / Right: Cheese" */
export function formatPizzaSides(placements: PizzaPlacements): string {
  const left = toppingsForHalf(placements, 'left');
  const right = toppingsForHalf(placements, 'right');
  const leftText = left.length > 0 ? left.join(', ') : 'Cheese';
  const rightText = right.length > 0 ? right.join(', ') : 'Cheese';
  return `Left: ${leftText} / Right: ${rightText}`;
}

/** Full cart/receipt line summary for a pizza, including size and extras. */
export function formatPizzaLineSummary(selection: PizzaSelection): string {
  const parts: string[] = [];
  parts.push(selection.size === 'small' ? 'Small' : 'Large');
  parts.push(formatPizzaSides(selection.placements));
  if (selection.extraCheese) parts.push('Extra cheese');
  if (selection.glutenFree) parts.push('Gluten-free');
  return parts.join(' · ');
}

export function toPizzaSelectionRequest(selection: PizzaSelection): PizzaSelection {
  return {
    size: selection.size,
    placements: normalizePizzaPlacements(selection.placements),
    extraCheese: Boolean(selection.extraCheese),
    glutenFree: Boolean(selection.glutenFree),
  };
}
