/**
 * Confirmed Clover bindings for the guest app.
 *
 * ONLY confirmed IDs live here. Runtime code (guest-menu, guest-test-order,
 * and future ordering endpoints) must resolve Clover items/groups/modifiers
 * by these IDs — never by matching names.
 *
 * Empty / missing entry = not confirmed → the guest app shows that item (or
 * option) as unavailable and never falls back to the closest name match.
 *
 * Populated after answering the guest-menu-match audit questions.
 */
export interface CloverOptionBinding {
  /** Default / whole-pizza modifier ID. */
  whole?: string;
  /** Left-half modifier ID, when Clover models placements separately. */
  left?: string;
  /** Right-half modifier ID, when Clover models placements separately. */
  right?: string;
}

export interface CloverMap {
  /** guest item id → Clover inventory item id */
  items: Record<string, string>;
  /** guest modifier group id → Clover modifier group id */
  modifierGroups: Record<string, string>;
  /** guest modifier id (sizes, sides, sauces, temperatures…) → Clover modifier id */
  modifiers: Record<string, string>;
  /** guest pizza topping id → Clover modifier id(s), including Left/Right/Whole when present */
  toppings: Record<string, string | CloverOptionBinding>;
  /**
   * Guest pseudo-options that are not modifier groups in the seed menu:
   *   extraCheese, glutenFree,
   *   "burger-temperature:rare" … "burger-temperature:well-done"
   */
  options: Record<string, string | undefined>;
}

export const CLOVER_MAP: CloverMap = {
  items: {},
  modifierGroups: {},
  modifiers: {},
  toppings: {},
  options: {},
};
