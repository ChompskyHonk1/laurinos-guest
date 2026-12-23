// Server-side cart validation and pricing for guest-test-order.
//
// Mirrors the guest app's quoteOrder rules (src/lib/api.ts, src/lib/pizza.ts)
// using the mapped live menu, so a client can never dictate prices.

import {
  HALF_TOPPING_SAME_PRICE,
  MAX_QUANTITY,
  MAX_SPECIAL_INSTRUCTIONS,
  PIZZA_EXTRA_CHEESE_CENTS,
  PIZZA_GLUTEN_FREE_CENTS,
  PIZZA_TOPPING_MAX_PER_HALF,
  PIZZA_TOPPING_NAMES,
  PIZZA_TOPPING_PRICE_CENTS,
  PIZZA_TOPPINGS,
  TAX_RATE,
} from "./guestCatalog.ts";
import type { Item, MenuResponse, ModifierGroup } from "./guestMenu.ts";

export type PizzaSize = "small" | "large";
export type PizzaPlacement = "whole" | "left" | "right";

export interface PizzaSelection {
  size: PizzaSize;
  placements: Record<string, PizzaPlacement>;
  extraCheese: boolean;
  glutenFree: boolean;
}

export interface CartItemRequest {
  itemId: string;
  quantity: number;
  modifierIds?: string[];
  specialInstructions?: string;
  pizza?: PizzaSelection;
}

export interface SelectedModifier {
  id: string;
  name: string;
  price: number;
}

export interface PricedLine {
  itemId: string;
  name: string;
  quantity: number;
  basePrice: number;
  unitPrice: number;
  lineTotal: number;
  modifiers: SelectedModifier[];
  specialInstructions?: string;
  pizza?: PizzaSelection;
}

export interface PricedCart {
  lines: PricedLine[];
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  taxRate: number;
}

export class OrderValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "OrderValidationError";
    this.code = code;
  }
}

function isPizzaSelection(value: unknown): value is PizzaSelection {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    (candidate.size === "small" || candidate.size === "large") &&
    typeof candidate.extraCheese === "boolean" &&
    typeof candidate.glutenFree === "boolean" &&
    candidate.placements !== null &&
    typeof candidate.placements === "object"
  );
}

function parsePizzaRequest(raw: unknown, item: Item): PizzaSelection | null {
  if (raw === undefined || raw === null) return null;
  if (!isPizzaSelection(raw)) {
    throw new OrderValidationError(
      "invalid_modifiers",
      `${item.name}: pizza selections could not be read.`,
    );
  }
  if (!item.pizza && item.categoryId !== "pizzas") {
    throw new OrderValidationError(
      "invalid_modifiers",
      `${item.name} is not a build-your-own pizza.`,
    );
  }

  const placements: Record<string, PizzaPlacement> = {};
  for (const [toppingId, placement] of Object.entries(raw.placements)) {
    if (!(toppingId in PIZZA_TOPPING_NAMES)) {
      throw new OrderValidationError(
        "invalid_modifiers",
        `${item.name}: one of your toppings is unavailable.`,
      );
    }
    if (placement !== "whole" && placement !== "left" && placement !== "right") {
      throw new OrderValidationError(
        "invalid_modifiers",
        `${item.name}: invalid topping placement.`,
      );
    }
    placements[toppingId] = placement;
  }

  let left = 0;
  let right = 0;
  for (const placement of Object.values(placements)) {
    if (placement === "whole") {
      left += 1;
      right += 1;
    } else if (placement === "left") {
      left += 1;
    } else if (placement === "right") {
      right += 1;
    }
  }
  if (left > PIZZA_TOPPING_MAX_PER_HALF) {
    throw new OrderValidationError(
      "invalid_modifiers",
      `${item.name}: left half can have at most ${PIZZA_TOPPING_MAX_PER_HALF} toppings.`,
    );
  }
  if (right > PIZZA_TOPPING_MAX_PER_HALF) {
    throw new OrderValidationError(
      "invalid_modifiers",
      `${item.name}: right half can have at most ${PIZZA_TOPPING_MAX_PER_HALF} toppings.`,
    );
  }

  return {
    size: raw.size,
    placements,
    extraCheese: Boolean(raw.extraCheese),
    glutenFree: Boolean(raw.glutenFree),
  };
}

function findPizzaSizeModifier(
  groups: ModifierGroup[],
  size: PizzaSize,
): SelectedModifier | null {
  for (const group of groups) {
    for (const modifier of group.modifiers) {
      if (modifier.name.trim().toLowerCase() === size) return modifier;
    }
  }
  return null;
}

function computePizzaExtras(
  selection: PizzaSelection,
  included: Iterable<string>,
): number {
  const includedSet = new Set(included);
  let total = 0;
  for (const [toppingId, placement] of Object.entries(selection.placements)) {
    if (!(toppingId in PIZZA_TOPPING_NAMES)) continue;
    if (includedSet.has(toppingId)) continue;
    const full = PIZZA_TOPPING_PRICE_CENTS[selection.size];
    total += placement === "whole" || HALF_TOPPING_SAME_PRICE
      ? full
      : Math.round(full / 2);
  }
  if (selection.extraCheese) total += PIZZA_EXTRA_CHEESE_CENTS[selection.size];
  if (selection.glutenFree) total += PIZZA_GLUTEN_FREE_CENTS;
  return total;
}

export function formatPizzaLineSummary(selection: PizzaSelection): string {
  const namesFor = (half: "left" | "right") => {
    const names: string[] = [];
    for (const topping of PIZZA_TOPPINGS) {
      const placement = selection.placements[topping.id];
      if (placement === "whole" || placement === half) names.push(topping.name);
    }
    return names.length > 0 ? names.join(", ") : "Cheese";
  };
  const parts = [
    selection.size === "small" ? "Small" : "Large",
    `Left: ${namesFor("left")} / Right: ${namesFor("right")}`,
  ];
  if (selection.extraCheese) parts.push("Extra cheese");
  if (selection.glutenFree) parts.push("Gluten-free");
  return parts.join(" · ");
}

/** Validates a guest cart against the mapped menu and recomputes all prices. */
export function priceCart(
  menu: MenuResponse,
  rawItems: unknown,
  tipInput: unknown = 0,
): PricedCart {
  const tip = Number(tipInput ?? 0);
  if (!Number.isFinite(tip) || tip < 0 || !Number.isInteger(tip)) {
    throw new OrderValidationError("invalid_input", "Tip must be a non-negative whole number of cents.");
  }

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new OrderValidationError("invalid_cart", "Your order needs at least one item.");
  }
  if (rawItems.length > 50) {
    throw new OrderValidationError("invalid_cart", "Too many items in one order.");
  }

  const itemsById = new Map(menu.items.map((item) => [item.id, item]));
  const groupsById = new Map(menu.modifierGroups.map((group) => [group.id, group]));

  let totalUnits = 0;
  const lines: PricedLine[] = rawItems.map((rawLine) => {
    if (!rawLine || typeof rawLine !== "object") {
      throw new OrderValidationError("invalid_cart", "One of your cart items is invalid.");
    }
    const line = rawLine as Record<string, unknown>;
    if (typeof line.itemId !== "string") {
      throw new OrderValidationError("invalid_cart", "One of your cart items is invalid.");
    }
    const quantity = Number(line.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new OrderValidationError("invalid_cart", "Quantities must be between 1 and 20.");
    }
    totalUnits += quantity;

    const item = itemsById.get(line.itemId);
    if (!item) {
      throw new OrderValidationError("item_unavailable", "One of your items is no longer on the menu.");
    }
    if (!item.available) {
      throw new OrderValidationError("item_unavailable", `${item.name} is currently unavailable.`);
    }
    if (item.price === null) {
      throw new OrderValidationError(
        "item_unavailable",
        `${item.name} is market price — call to order.`,
      );
    }

    const specialInstructions =
      typeof line.specialInstructions === "string" ? line.specialInstructions.trim() : "";
    if (specialInstructions.length > MAX_SPECIAL_INSTRUCTIONS) {
      throw new OrderValidationError(
        "invalid_cart",
        `Special instructions for ${item.name} are limited to ${MAX_SPECIAL_INSTRUCTIONS} characters.`,
      );
    }

    if (line.modifierIds !== undefined && !Array.isArray(line.modifierIds)) {
      throw new OrderValidationError("invalid_modifiers", `${item.name}: options could not be read.`);
    }
    const modifierIds = Array.isArray(line.modifierIds)
      ? line.modifierIds.map((id) => String(id))
      : [];
    const selectedIds = new Set(modifierIds);
    if (selectedIds.size !== modifierIds.length) {
      throw new OrderValidationError(
        "invalid_modifiers",
        `${item.name}: each option can only be selected once.`,
      );
    }

    const itemGroups = item.modifierGroupIds
      .map((groupId) => groupsById.get(groupId))
      .filter((group): group is ModifierGroup => Boolean(group));

    const pizzaSelection = parsePizzaRequest(line.pizza, item);

    if (pizzaSelection) {
      const sizeModifier = findPizzaSizeModifier(itemGroups, pizzaSelection.size);
      if (!sizeModifier) {
        throw new OrderValidationError("invalid_modifiers", `${item.name}: size is not available.`);
      }
      for (const modifierId of selectedIds) {
        if (modifierId !== sizeModifier.id) {
          throw new OrderValidationError(
            "invalid_modifiers",
            `${item.name}: one of your selections is no longer available. Please choose again.`,
          );
        }
      }

      const included = item.pizza?.includedToppings ?? [];
      const pizzaExtras = computePizzaExtras(pizzaSelection, included);
      const modifiers: SelectedModifier[] = [
        { id: sizeModifier.id, name: sizeModifier.name, price: sizeModifier.price },
      ];
      if (pizzaSelection.extraCheese) {
        modifiers.push({
          id: "pizza-extra-cheese",
          name: "Extra Cheese",
          price: PIZZA_EXTRA_CHEESE_CENTS[pizzaSelection.size],
        });
      }
      if (pizzaSelection.glutenFree) {
        modifiers.push({
          id: "pizza-gluten-free",
          name: "Gluten-Free",
          price: PIZZA_GLUTEN_FREE_CENTS,
        });
      }
      const unitPrice = item.price + sizeModifier.price + pizzaExtras;
      const output: PricedLine = {
        itemId: item.id,
        name: item.name,
        quantity,
        basePrice: item.price,
        unitPrice,
        lineTotal: unitPrice * quantity,
        modifiers,
        pizza: pizzaSelection,
      };
      if (specialInstructions) output.specialInstructions = specialInstructions;
      return output;
    }

    const validModifierIds = new Set<string>();
    for (const group of itemGroups) {
      for (const modifier of group.modifiers) validModifierIds.add(modifier.id);
    }
    for (const modifierId of selectedIds) {
      if (!validModifierIds.has(modifierId)) {
        throw new OrderValidationError(
          "invalid_modifiers",
          `${item.name}: one of your selections is no longer available. Please choose again.`,
        );
      }
    }

    const modifiers: SelectedModifier[] = [];
    for (const group of itemGroups) {
      const chosen = group.modifiers.filter((modifier) => selectedIds.has(modifier.id));
      if (chosen.length < group.minRequired) {
        throw new OrderValidationError(
          "invalid_modifiers",
          `${item.name}: choose ${group.minRequired === 1 ? "an option" : `at least ${group.minRequired}`} for ${group.name}.`,
        );
      }
      if (chosen.length > group.maxAllowed) {
        throw new OrderValidationError(
          "invalid_modifiers",
          `${item.name}: choose up to ${group.maxAllowed} for ${group.name}.`,
        );
      }
      for (const modifier of chosen) {
        modifiers.push({ id: modifier.id, name: modifier.name, price: modifier.price });
      }
    }

    const unitPrice = item.price + modifiers.reduce((sum, modifier) => sum + modifier.price, 0);
    const output: PricedLine = {
      itemId: item.id,
      name: item.name,
      quantity,
      basePrice: item.price,
      unitPrice,
      lineTotal: unitPrice * quantity,
      modifiers,
    };
    if (specialInstructions) output.specialInstructions = specialInstructions;
    return output;
  });

  if (totalUnits > 50) {
    throw new OrderValidationError("invalid_cart", "Too many items in one test order.");
  }

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const tax = Math.round(Math.max(0, subtotal) * TAX_RATE);
  return {
    lines,
    subtotal,
    tax,
    tip,
    total: subtotal + tax + tip,
    taxRate: TAX_RATE,
  };
}
