import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Cart, Item, ModifierGroup, Order, OrderLine, SelectedModifier } from '../lib/api';
import { MAX_QUANTITY } from '../lib/api';
import { toCartRequest } from '../lib/menu';
import { PIZZA_EXTRA_CHEESE_CENTS, PIZZA_GLUTEN_FREE_CENTS } from '../config/pizza';
import {
  computePizzaExtras,
  findPizzaSizeModifier,
  isPizzaSelection,
  normalizePizzaPlacements,
  type PizzaSelection,
} from '../lib/pizza';

export interface CartLine extends OrderLine {
  /** Client-only key used for editing the line in the cart. */
  lineId: string;
}

export interface AddToCartInput {
  item: Item;
  modifierGroups: ModifierGroup[];
  selectedModifierIds: string[];
  quantity: number;
  specialInstructions: string;
  pizza?: PizzaSelection;
}

interface CartContextValue {
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  addItem: (input: AddToCartInput) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  removeLine: (lineId: string) => void;
  clearCart: () => void;
  replaceWithOrder: (order: Order) => void;
  getCartRequest: () => Cart;
}

const CART_STORAGE_KEY = 'laurinos.cart.v1';

const CartContext = createContext<CartContextValue | null>(null);

function pizzaKey(pizza: PizzaSelection | undefined): string {
  if (!pizza) return '';
  const placements = Object.entries(pizza.placements)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, placement]) => `${id}:${placement}`)
    .join(',');
  return `|${pizza.size}|${placements}|${pizza.extraCheese ? 'cheese' : ''}|${pizza.glutenFree ? 'gf' : ''}`;
}

function makeLineId(
  itemId: string,
  modifierIds: string[],
  specialInstructions: string,
  pizza?: PizzaSelection,
): string {
  return `${itemId}|${modifierIds.join(',')}|${specialInstructions.trim().toLowerCase()}${pizzaKey(pizza)}`;
}

function makeLineIdFromLine(line: OrderLine): string {
  return makeLineId(
    line.itemId,
    line.modifiers.map((modifier) => modifier.id),
    line.specialInstructions ?? '',
    line.pizza,
  );
}

function isSelectedModifier(value: unknown): value is SelectedModifier {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.price === 'number'
  );
}

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.lineId === 'string' &&
    typeof candidate.itemId === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.imageUrl === 'string' &&
    typeof candidate.quantity === 'number' &&
    Number.isInteger(candidate.quantity) &&
    candidate.quantity >= 1 &&
    candidate.quantity <= MAX_QUANTITY &&
    typeof candidate.basePrice === 'number' &&
    typeof candidate.unitPrice === 'number' &&
    typeof candidate.lineTotal === 'number' &&
    Array.isArray(candidate.modifiers) &&
    candidate.modifiers.every(isSelectedModifier) &&
    (candidate.specialInstructions === undefined || typeof candidate.specialInstructions === 'string') &&
    (candidate.pizza === undefined || isPizzaSelection(candidate.pizza))
  );
}

function loadInitialCart(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isCartLine)
      .map((line) => ({
        ...line,
        lineTotal: line.unitPrice * line.quantity,
      }));
  } catch {
    return [];
  }
}

function appendOrMerge(lines: CartLine[], incoming: CartLine): CartLine[] {
  const existingIndex = lines.findIndex((line) => line.lineId === incoming.lineId);
  if (existingIndex === -1) return [...lines, incoming];
  return lines.map((line, index) =>
    index === existingIndex
      ? {
          ...line,
          quantity: Math.min(MAX_QUANTITY, line.quantity + incoming.quantity),
          lineTotal: line.unitPrice * Math.min(MAX_QUANTITY, line.quantity + incoming.quantity),
        }
      : line,
  );
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(loadInitialCart);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Cart still works in memory if storage is unavailable.
    }
  }, [lines]);

  const addItem = useCallback((input: AddToCartInput) => {
    const { item, modifierGroups, selectedModifierIds, quantity, specialInstructions, pizza } = input;
    if (item.price === null) return;

    const selected = new Set(selectedModifierIds);
    const safeQuantity = Math.max(1, Math.min(MAX_QUANTITY, Math.round(quantity)));
    const trimmedInstructions = specialInstructions.trim().slice(0, 240);

    let modifiers: SelectedModifier[] = [];
    let unitPrice = item.price;
    let normalizedPizza: PizzaSelection | undefined;

    if (pizza) {
      const sizeModifier = findPizzaSizeModifier(modifierGroups, pizza.size);
      normalizedPizza = {
        size: pizza.size,
        placements: normalizePizzaPlacements(pizza.placements),
        extraCheese: pizza.extraCheese,
        glutenFree: pizza.glutenFree,
      };
      if (sizeModifier) {
        modifiers.push({ id: sizeModifier.id, name: sizeModifier.name, price: sizeModifier.price });
      }
      if (normalizedPizza.extraCheese) {
        modifiers.push({
          id: 'pizza-extra-cheese',
          name: 'Extra Cheese',
          price: PIZZA_EXTRA_CHEESE_CENTS[normalizedPizza.size],
        });
      }
      if (normalizedPizza.glutenFree) {
        modifiers.push({
          id: 'pizza-gluten-free',
          name: 'Gluten-Free',
          price: PIZZA_GLUTEN_FREE_CENTS,
        });
      }
      const extras = computePizzaExtras(normalizedPizza, item.pizza?.includedToppings ?? []);
      unitPrice =
        item.price + (sizeModifier?.price ?? 0) + extras.total;
    } else {
      for (const group of modifierGroups) {
        for (const modifier of group.modifiers) {
          if (selected.has(modifier.id)) {
            modifiers.push({ id: modifier.id, name: modifier.name, price: modifier.price });
          }
        }
      }
      unitPrice = item.price + modifiers.reduce((sum, modifier) => sum + modifier.price, 0);
    }

    const lineId = makeLineId(
      item.id,
      modifiers.map((modifier) => modifier.id),
      trimmedInstructions,
      normalizedPizza,
    );

    const incoming: CartLine = {
      lineId,
      itemId: item.id,
      name: item.name,
      imageUrl: item.imageUrl,
      quantity: safeQuantity,
      basePrice: item.price,
      unitPrice,
      lineTotal: unitPrice * safeQuantity,
      modifiers,
      ...(trimmedInstructions ? { specialInstructions: trimmedInstructions } : {}),
      ...(normalizedPizza ? { pizza: normalizedPizza } : {}),
    };

    setLines((current) => appendOrMerge(current, incoming));
  }, []);

  const updateQuantity = useCallback((lineId: string, quantity: number) => {
    if (quantity <= 0) {
      setLines((current) => current.filter((line) => line.lineId !== lineId));
      return;
    }
    const safeQuantity = Math.min(MAX_QUANTITY, Math.round(quantity));
    setLines((current) =>
      current.map((line) =>
        line.lineId === lineId
          ? { ...line, quantity: safeQuantity, lineTotal: line.unitPrice * safeQuantity }
          : line,
      ),
    );
  }, []);

  const removeLine = useCallback((lineId: string) => {
    setLines((current) => current.filter((line) => line.lineId !== lineId));
  }, []);

  const clearCart = useCallback(() => {
    setLines([]);
  }, []);

  const replaceWithOrder = useCallback((order: Order) => {
    let next: CartLine[] = [];
    for (const item of order.items) {
      const safeQuantity = Math.max(1, Math.min(MAX_QUANTITY, item.quantity));
      const incoming: CartLine = {
        ...item,
        quantity: safeQuantity,
        lineTotal: item.unitPrice * safeQuantity,
        lineId: makeLineIdFromLine(item),
      };
      next = appendOrMerge(next, incoming);
    }
    setLines(next);
  }, []);

  const getCartRequest = useCallback((): Cart => toCartRequest(lines), [lines]);

  const itemCount = useMemo(() => lines.reduce((sum, line) => sum + line.quantity, 0), [lines]);
  const subtotal = useMemo(() => lines.reduce((sum, line) => sum + line.lineTotal, 0), [lines]);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      itemCount,
      subtotal,
      addItem,
      updateQuantity,
      removeLine,
      clearCart,
      replaceWithOrder,
      getCartRequest,
    }),
    [
      lines,
      itemCount,
      subtotal,
      addItem,
      updateQuantity,
      removeLine,
      clearCart,
      replaceWithOrder,
      getCartRequest,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
