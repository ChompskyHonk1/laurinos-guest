/**
 * Pizza builder configuration.
 *
 * All prices are extra charges in cents on top of the pizza's base (small)
 * price, which itself comes from the menu item and its size modifier.
 */
export const PIZZA_TOPPING_MAX_PER_HALF = 6;

/**
 * The current business rule is that a half topping costs the same as a whole
 * topping. Flip this to `false` to charge half price for left/right toppings.
 */
export const HALF_TOPPING_SAME_PRICE = true;

export const PIZZA_TOPPING_PRICE_CENTS = {
  small: 100,
  large: 200,
} as const;

export const PIZZA_EXTRA_CHEESE_CENTS = {
  small: 500,
  large: 800,
} as const;

export const PIZZA_GLUTEN_FREE_CENTS = 700;

export interface PizzaToppingDef {
  id: string;
  name: string;
}

/** The 26 available pizza toppings, in menu order. */
export const PIZZA_TOPPINGS: PizzaToppingDef[] = [
  { id: 'artichoke', name: 'Artichoke' },
  { id: 'anchovy', name: 'Anchovy' },
  { id: 'bacon', name: 'Bacon' },
  { id: 'basil', name: 'Basil' },
  { id: 'broccoli', name: 'Broccoli' },
  { id: 'chicken', name: 'Chicken' },
  { id: 'eggplant', name: 'Eggplant' },
  { id: 'diced-tomatoes', name: 'Diced Tomatoes' },
  { id: 'feta', name: 'Feta' },
  { id: 'garlic', name: 'Garlic' },
  { id: 'green-peppers', name: 'Green Peppers' },
  { id: 'ham', name: 'Ham' },
  { id: 'jalapenos', name: 'Jalapeños' },
  { id: 'linguica', name: 'Linguica' },
  { id: 'meatball', name: 'Meatball' },
  { id: 'mushrooms', name: 'Mushrooms' },
  { id: 'olives', name: 'Olives' },
  { id: 'onions', name: 'Onions' },
  { id: 'pepperoni', name: 'Pepperoni' },
  { id: 'pesto', name: 'Pesto' },
  { id: 'pineapple', name: 'Pineapple' },
  { id: 'ricotta', name: 'Ricotta' },
  { id: 'salami', name: 'Salami' },
  { id: 'spinach', name: 'Spinach' },
  { id: 'sausage', name: 'Sausage' },
  { id: 'roasted-red-peppers', name: 'Roasted Red Peppers' },
];

export const PIZZA_TOPPING_IDS = new Set(PIZZA_TOPPINGS.map((topping) => topping.id));

export const PIZZA_TOPPING_NAMES: Record<string, string> = Object.fromEntries(
  PIZZA_TOPPINGS.map((topping) => [topping.id, topping.name]),
);
