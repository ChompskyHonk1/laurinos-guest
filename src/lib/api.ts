import seedJson from '../data/seed.json';
import { menuPhoto, offerPhoto } from '../data/photos';
import { TAX_RATE } from '../config/tax';
import {
  PIZZA_EXTRA_CHEESE_CENTS,
  PIZZA_GLUTEN_FREE_CENTS,
  PIZZA_TOPPING_NAMES,
  PIZZA_TOPPINGS,
} from '../config/pizza';
import { evaluateBirthdayDessertDiscount, evaluatePromo } from './promos';
import { validatePickupTime } from './pickup';
import { getZonedParts } from './time';
import {
  GUEST_AUTH_ENABLED,
  authSignOut,
  authUpdateProfile,
  getAuthProfile,
} from './auth';
import {
  computePizzaExtras,
  findPizzaSizeModifier,
  isPizzaSelection,
  pizzaPlacementIssue,
  type PizzaPlacement,
  type PizzaSelection,
} from './pizza';

export { TAX_RATE } from '../config/tax';

/* -------------------------------------------------------------------------- */
/*  Domain types — shaped to mirror Clover so this file can be swapped later.  */
/* -------------------------------------------------------------------------- */

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
}

export interface Modifier {
  id: string;
  name: string;
  /** Price delta in cents. */
  price: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  minRequired: number;
  maxAllowed: number;
  modifiers: Modifier[];
}

export interface PizzaItemConfig {
  /** Toppings that come on a specialty pizza by default (no extra charge). */
  includedToppings: string[];
}

export interface Item {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  /** Base price in cents. `null` means market price ("MP") and is never orderable. */
  price: number | null;
  imageUrl: string;
  available: boolean;
  modifierGroupIds: string[];
  /** Present on pizzas; included toppings can be removed without a refund. */
  pizza?: PizzaItemConfig;
}

export type OrderStatus = 'received' | 'in_kitchen' | 'ready' | 'picked_up';

export interface SelectedModifier {
  id: string;
  name: string;
  /** Price delta in cents. */
  price: number;
}

/** One line as it appears on a quote or receipt. All money values are cents. */
export interface OrderLine {
  itemId: string;
  name: string;
  imageUrl: string;
  quantity: number;
  basePrice: number;
  unitPrice: number;
  lineTotal: number;
  modifiers: SelectedModifier[];
  specialInstructions?: string;
  /** Pizza builder selections (size, per-half toppings, extras). */
  pizza?: PizzaSelection;
}

export interface Order {
  id: string;
  items: OrderLine[];
  subtotal: number;
  /** Total discount (promo + birthday) in cents; absent on legacy orders. */
  discount?: number;
  promoCode?: string;
  promoDiscount?: number;
  birthdayDiscount?: number;
  discountLabel?: string;
  tax: number;
  tip: number;
  total: number;
  /** ISO 8601 timestamp. */
  pickupTime: string;
  status: OrderStatus;
  /** ISO 8601 timestamp. */
  createdAt: string;
}

export interface Offer {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  /** ISO 8601 timestamp. */
  expiresAt: string;
  code: string;
}

export interface Profile {
  id: string;
  firstName: string;
  phone: string;
  email: string;
  /** `YYYY-MM-DD`, or `''` when not set. */
  birthday: string;
  marketingOptIn: boolean;
}

/**
 * Account-bound birthday reward state. The opaque `rewardId` is issued by the
 * account layer (never derived from the birthday) and redeemed once per year.
 */
export interface BirthdayReward {
  /** Opaque, account-bound token. Backend must issue and verify this. */
  rewardId: string;
  year: number;
  /** True only during the guest's birthday month and before redemption. */
  active: boolean;
  redeemed: boolean;
  redeemedAt: string | null;
  birthday: string;
  monthName: string;
}

/* ----------------------------- Function payloads ---------------------------- */

export interface MenuResponse {
  categories: Category[];
  items: Item[];
  modifierGroups: ModifierGroup[];
}

export interface ItemDetail {
  item: Item;
  category: Category;
  modifierGroups: ModifierGroup[];
}

/** What the cart sends to the API. The API recalculates all prices from menu data. */
export interface CartItemRequest {
  itemId: string;
  quantity: number;
  modifierIds: string[];
  specialInstructions?: string;
  pizza?: PizzaSelection;
}

export interface Cart {
  items: CartItemRequest[];
}

export interface OrderQuote {
  lines: OrderLine[];
  subtotal: number;
  /** Combined discount (promo + birthday) applied before tax. */
  discount: number;
  promoCode?: string;
  promoDiscount: number;
  birthdayRewardId?: string;
  birthdayDiscount: number;
  discountLabel?: string;
  tax: number;
  tip: number;
  total: number;
  /** Configured rate, e.g. 0.0625 for the Massachusetts meals tax. */
  taxRate: number;
}

export type SignInInput =
  | { channel: 'email'; email: string; code: string }
  | { channel: 'phone'; phone: string; code: string };

export type ProfileUpdate = Partial<
  Pick<Profile, 'firstName' | 'phone' | 'email' | 'birthday' | 'marketingOptIn'>
>;

export type ApiErrorCode =
  | 'invalid_input'
  | 'invalid_cart'
  | 'invalid_modifiers'
  | 'item_unavailable'
  | 'invalid_pickup_time'
  | 'payment_required'
  | 'invalid_promo'
  | 'invalid_reward'
  | 'unauthorized'
  | 'not_found';

export class ApiError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

/* -------------------------------------------------------------------------- */
/*  Mock implementation details                                               */
/* -------------------------------------------------------------------------- */

export const MAX_SPECIAL_INSTRUCTIONS = 240;
export const MAX_QUANTITY = 20;

// Short demo timers so the order status screen visibly progresses while testing.
// A real backend will supply the status directly.
const LIVE_STATUS_STEPS: Array<{ untilMs: number; status: OrderStatus }> = [
  { untilMs: 12_000, status: 'received' },
  { untilMs: 30_000, status: 'in_kitchen' },
  { untilMs: 48_000, status: 'ready' },
  { untilMs: Number.POSITIVE_INFINITY, status: 'picked_up' },
];

const STORAGE_KEYS = {
  profile: 'laurinos.profile.v1',
  orders: 'laurinos.orders.v1',
  session: 'laurinos.session.v1',
  liveOrders: 'laurinos.live-orders.v1',
  birthdayRewards: 'laurinos.birthday-rewards.v1',
} as const;

interface SeedData {
  categories: Category[];
  items: Item[];
  modifierGroups: ModifierGroup[];
  offers: Offer[];
  profile: Profile;
  orders: Order[];
}

const seed = seedJson as unknown as SeedData;

const categoriesById = new Map(seed.categories.map((category) => [category.id, category]));
const itemsById = new Map(seed.items.map((item) => [item.id, item]));
const modifierGroupsById = new Map(seed.modifierGroups.map((group) => [group.id, group]));

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readStorage<T>(key: string, fallback: T): T {
  const storage = getStorage();
  if (!storage) return clone(fallback);
  try {
    const raw = storage.getItem(key);
    if (raw === null) return clone(fallback);
    return JSON.parse(raw) as T;
  } catch {
    return clone(fallback);
  }
}

function writeStorage(key: string, value: unknown): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable (private mode quota); the in-memory mock still works.
  }
}

function removeStorage(key: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore unavailable storage.
  }
}

function isSignedIn(): boolean {
  // Session values are stored as JSON (`"signed_in"` / `"signed_out"`).
  return readStorage<string>(STORAGE_KEYS.session, 'signed_in') !== 'signed_out';
}

function getStoredProfile(): Profile | null {
  return readStorage<Profile | null>(STORAGE_KEYS.profile, null);
}

function readLiveOrderIds(): string[] {
  return readStorage<string[]>(STORAGE_KEYS.liveOrders, []);
}

function writeLiveOrderIds(ids: string[]): void {
  writeStorage(STORAGE_KEYS.liveOrders, ids);
}

function itemImage(item: Item): string {
  return menuPhoto(item.id) || item.imageUrl || '';
}

function withItemPhoto(item: Item): Item {
  return { ...item, imageUrl: itemImage(item) };
}

function mockLiveStatus(createdAt: string): OrderStatus {
  const elapsed = Date.now() - new Date(createdAt).getTime();
  for (const step of LIVE_STATUS_STEPS) {
    if (elapsed < step.untilMs) return step.status;
  }
  return 'picked_up';
}

/**
 * Reads orders from local mock storage, falling back to seed.json. When
 * `advanceLive` is true, newly submitted demo orders move through the kitchen
 * steps based on elapsed time.
 */
function loadOrders(advanceLive: boolean): Order[] {
  const stored = readStorage<Order[] | null>(STORAGE_KEYS.orders, null);
  const seedOrders = clone(seed.orders).map((order) => ({
    ...order,
    items: order.items.map((line) => ({
      ...line,
      imageUrl: menuPhoto(line.itemId) || line.imageUrl || '',
    })),
  }));
  const orders = stored ?? seedOrders;
  if (!advanceLive) return orders;

  const liveIds = readLiveOrderIds();
  if (liveIds.length === 0) return orders;

  let changed = false;
  const next = orders.map((order) => {
    if (!liveIds.includes(order.id)) return order;
    const nextStatus = mockLiveStatus(order.createdAt);
    if (nextStatus === order.status) return order;
    changed = true;
    return { ...order, status: nextStatus };
  });
  if (changed) writeStorage(STORAGE_KEYS.orders, next);
  return next;
}

function saveOrders(orders: Order[]): void {
  writeStorage(STORAGE_KEYS.orders, orders);
}

function nextOrderId(orders: Order[]): string {
  const highest = orders.reduce((max, order) => {
    const match = /^LT-(\d+)$/.exec(order.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 1042);
  return `LT-${highest + 1}`;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function assertValidEmail(email: string): void {
  if (!EMAIL_RE.test(normalizeEmail(email))) {
    throw new ApiError('invalid_input', 'Enter a valid email address.');
  }
}

function assertValidPhone(phone: string): void {
  const digits = phoneDigits(phone);
  if (digits.length < 10 || digits.length > 15) {
    throw new ApiError('invalid_input', 'Enter a valid phone number.');
  }
}

function assertValidBirthday(birthday: string): void {
  if (birthday === '') return;
  if (!ISO_DATE_RE.test(birthday)) {
    throw new ApiError('invalid_input', 'Enter your birthday as a valid date.');
  }
  const [year, month, day] = birthday.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!valid || year < 1900 || date.getTime() > Date.now()) {
    throw new ApiError('invalid_input', 'Enter your birthday as a valid date.');
  }
}

/* --------------------------- Birthday reward mock -------------------------- */

interface StoredBirthdayReward {
  rewardId: string;
  year: number;
  redeemedAt: string | null;
}

type BirthdayRewardStore = Record<string, StoredBirthdayReward>;

function readBirthdayRewards(): BirthdayRewardStore {
  return readStorage<BirthdayRewardStore>(STORAGE_KEYS.birthdayRewards, {});
}

function writeBirthdayRewards(store: BirthdayRewardStore): void {
  writeStorage(STORAGE_KEYS.birthdayRewards, store);
}

function rewardStorageKey(profileId: string, year: number): string {
  return `${profileId}:${year}`;
}

/** Opaque, non-guessable reward ID. Backend should issue equivalent random ID. */
function makeOpaqueRewardId(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function currentYearNY(now = new Date()): number {
  return getZonedParts(now).year;
}

function birthdayMonthActive(profile: Profile, now = new Date()): boolean {
  if (!profile.birthday) return false;
  const [, month] = profile.birthday.split('-').map(Number);
  return month === getZonedParts(now).month;
}

function ensureBirthdayRewardRecord(
  profile: Profile,
  now = new Date(),
): StoredBirthdayReward | null {
  if (!profile.birthday) return null;
  const year = currentYearNY(now);
  const key = rewardStorageKey(profile.id, year);
  const store = readBirthdayRewards();
  const existing = store[key];
  if (existing) return existing;
  const created: StoredBirthdayReward = {
    rewardId: makeOpaqueRewardId(),
    year,
    redeemedAt: null,
  };
  store[key] = created;
  writeBirthdayRewards(store);
  return created;
}

interface ValidatedReward {
  profile: Profile;
  key: string;
  record: StoredBirthdayReward;
}

/**
 * Validates an opaque birthday reward token against the signed-in account.
 * The real backend must verify the session, account, month, and annual usage.
 */
function validateBirthdayReward(rewardId: string, now: Date): ValidatedReward {
  if (!isSignedIn()) {
    throw new ApiError('invalid_reward', 'Sign in to use your birthday reward.');
  }
  const profile = getStoredProfile() ?? seed.profile;
  if (!profile.birthday) {
    throw new ApiError('invalid_reward', 'Add your birthday to your account first.');
  }
  if (!birthdayMonthActive(profile, now)) {
    throw new ApiError(
      'invalid_reward',
      'Your birthday reward is available during your birthday month.',
    );
  }
  const record = ensureBirthdayRewardRecord(profile, now);
  if (!record || record.rewardId !== rewardId) {
    throw new ApiError('invalid_reward', "That birthday reward isn't available for this account.");
  }
  if (record.redeemedAt) {
    throw new ApiError('invalid_reward', 'Your birthday reward has already been used this year.');
  }
  const year = currentYearNY(now);
  return { profile, key: rewardStorageKey(profile.id, year), record };
}

function redeemBirthdayReward(rewardId: string, now: Date): void {
  const validated = validateBirthdayReward(rewardId, now);
  const store = readBirthdayRewards();
  const existing = store[validated.key] ?? validated.record;
  store[validated.key] = { ...existing, redeemedAt: now.toISOString() };
  writeBirthdayRewards(store);
}

/* --------------------------------- Pricing --------------------------------- */

interface QuoteExtras {
  promoCode?: string;
  birthdayRewardId?: string;
  now?: Date;
}

function parsePizzaRequest(
  raw: unknown,
  item: Item,
): PizzaSelection | null {
  if (raw === undefined || raw === null) return null;
  if (!isPizzaSelection(raw)) {
    throw new ApiError('invalid_modifiers', `${item.name}: pizza selections could not be read.`);
  }
  if (!item.pizza && item.categoryId !== 'pizzas') {
    throw new ApiError('invalid_modifiers', `${item.name} is not a build-your-own pizza.`);
  }
  if (!raw.placements || typeof raw.placements !== 'object') {
    throw new ApiError('invalid_modifiers', `${item.name}: choose your toppings again.`);
  }
  const placements: Record<string, PizzaPlacement> = {};
  for (const [toppingId, placement] of Object.entries(raw.placements as Record<string, unknown>)) {
    if (!(toppingId in PIZZA_TOPPING_NAMES)) {
      throw new ApiError('invalid_modifiers', `${item.name}: one of your toppings is unavailable.`);
    }
    if (placement !== 'whole' && placement !== 'left' && placement !== 'right') {
      throw new ApiError('invalid_modifiers', `${item.name}: invalid topping placement.`);
    }
    placements[toppingId] = placement;
  }
  const selection: PizzaSelection = {
    size: raw.size,
    placements,
    extraCheese: Boolean(raw.extraCheese),
    glutenFree: Boolean(raw.glutenFree),
  };
  const issue = pizzaPlacementIssue(selection.placements);
  if (issue) throw new ApiError('invalid_modifiers', `${item.name}: ${issue}`);
  return selection;
}

function quoteCartSync(cart: Cart, tip = 0, extras: QuoteExtras = {}): OrderQuote {
  if (!cart || !Array.isArray(cart.items)) {
    throw new ApiError('invalid_cart', 'Your order could not be read. Please start again.');
  }
  if (!Number.isFinite(tip) || tip < 0) {
    throw new ApiError('invalid_input', 'Tip must be zero or more.');
  }
  const tipCents = Math.round(tip);
  const now = extras.now ?? new Date();

  const emptyQuote = (): OrderQuote => ({
    lines: [],
    subtotal: 0,
    discount: 0,
    promoDiscount: 0,
    birthdayDiscount: 0,
    tax: 0,
    tip: 0,
    total: 0,
    taxRate: TAX_RATE,
  });

  if (cart.items.length === 0) return emptyQuote();

  const lines: OrderLine[] = cart.items.map((line) => {
    if (!line || typeof line.itemId !== 'string') {
      throw new ApiError('invalid_cart', 'One of your cart items is invalid.');
    }
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QUANTITY) {
      throw new ApiError('invalid_cart', 'Quantities must be between 1 and 20.');
    }

    const item = itemsById.get(line.itemId);
    if (!item) {
      throw new ApiError('item_unavailable', 'One of your items is no longer on the menu.');
    }
    if (!item.available) {
      throw new ApiError('item_unavailable', `${item.name} is currently unavailable.`);
    }
    if (item.price === null) {
      throw new ApiError('item_unavailable', `${item.name} is market price — call to order.`);
    }

    const specialInstructions =
      typeof line.specialInstructions === 'string' ? line.specialInstructions.trim() : '';
    if (specialInstructions.length > MAX_SPECIAL_INSTRUCTIONS) {
      throw new ApiError(
        'invalid_cart',
        `Special instructions for ${item.name} are limited to ${MAX_SPECIAL_INSTRUCTIONS} characters.`,
      );
    }

    const modifierIds = Array.isArray(line.modifierIds) ? line.modifierIds : [];
    const selectedIds = new Set(modifierIds);
    if (selectedIds.size !== modifierIds.length) {
      throw new ApiError('invalid_modifiers', `${item.name}: each option can only be selected once.`);
    }

    const itemGroups = item.modifierGroupIds
      .map((groupId) => modifierGroupsById.get(groupId))
      .filter((group): group is ModifierGroup => Boolean(group));

    const pizzaSelection = parsePizzaRequest(line.pizza, item);

    let modifiers: SelectedModifier[] = [];
    let unitPrice = item.price;

    if (pizzaSelection) {
      const sizeModifier = findPizzaSizeModifier(itemGroups, pizzaSelection.size);
      if (!sizeModifier) {
        throw new ApiError('invalid_modifiers', `${item.name}: size is not available.`);
      }
      if (selectedIds.size > 0) {
        for (const modifierId of selectedIds) {
          if (modifierId !== sizeModifier.id) {
            throw new ApiError(
              'invalid_modifiers',
              `${item.name}: one of your selections is no longer available. Please choose again.`,
            );
          }
        }
      }
      const included = item.pizza?.includedToppings ?? [];
      const pizzaExtras = computePizzaExtras(pizzaSelection, included);
      modifiers = [
        { id: sizeModifier.id, name: sizeModifier.name, price: sizeModifier.price },
      ];
      if (pizzaSelection.extraCheese) {
        modifiers.push({
          id: 'pizza-extra-cheese',
          name: 'Extra Cheese',
          price: PIZZA_EXTRA_CHEESE_CENTS[pizzaSelection.size],
        });
      }
      if (pizzaSelection.glutenFree) {
        modifiers.push({
          id: 'pizza-gluten-free',
          name: 'Gluten-Free',
          price: PIZZA_GLUTEN_FREE_CENTS,
        });
      }
      unitPrice = item.price + sizeModifier.price + pizzaExtras.total;
      const orderLine: OrderLine = {
        itemId: item.id,
        name: item.name,
        imageUrl: itemImage(item),
        quantity: line.quantity,
        basePrice: item.price,
        unitPrice,
        lineTotal: unitPrice * line.quantity,
        modifiers,
        pizza: pizzaSelection,
      };
      if (specialInstructions) orderLine.specialInstructions = specialInstructions;
      return orderLine;
    }

    // Non-pizza / legacy modifier path.
    const validModifierIds = new Set<string>();
    for (const group of itemGroups) {
      for (const modifier of group.modifiers) validModifierIds.add(modifier.id);
    }
    for (const modifierId of selectedIds) {
      if (!validModifierIds.has(modifierId)) {
        throw new ApiError(
          'invalid_modifiers',
          `${item.name}: one of your selections is no longer available. Please choose again.`,
        );
      }
    }

    for (const group of itemGroups) {
      const chosen = group.modifiers.filter((modifier) => selectedIds.has(modifier.id));
      if (chosen.length < group.minRequired) {
        throw new ApiError(
          'invalid_modifiers',
          `${item.name}: choose ${group.minRequired === 1 ? 'an option' : `at least ${group.minRequired}`} for ${group.name}.`,
        );
      }
      if (chosen.length > group.maxAllowed) {
        throw new ApiError(
          'invalid_modifiers',
          `${item.name}: choose up to ${group.maxAllowed} for ${group.name}.`,
        );
      }
      for (const modifier of chosen) {
        modifiers.push({ id: modifier.id, name: modifier.name, price: modifier.price });
      }
    }

    unitPrice = item.price + modifiers.reduce((sum, modifier) => sum + modifier.price, 0);
    const orderLine: OrderLine = {
      itemId: item.id,
      name: item.name,
      imageUrl: itemImage(item),
      quantity: line.quantity,
      basePrice: item.price,
      unitPrice,
      lineTotal: unitPrice * line.quantity,
      modifiers,
    };
    if (specialInstructions) orderLine.specialInstructions = specialInstructions;
    return orderLine;
  });

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const promoContext = {
    getItem: (itemId: string) => itemsById.get(itemId),
  };

  let promoCode: string | undefined;
  let promoDiscount = 0;
  let promoLabel: string | undefined;
  const rawPromoCode = extras.promoCode?.trim();
  if (rawPromoCode) {
    const promo = evaluatePromo(rawPromoCode, lines, promoContext, now);
    if (!promo.ok) throw new ApiError('invalid_promo', promo.message);
    promoCode = promo.code;
    promoDiscount = Math.min(promo.discount, subtotal);
    promoLabel = promo.label;
  }

  let birthdayRewardId: string | undefined;
  let birthdayDiscount = 0;
  let birthdayLabel: string | undefined;
  if (extras.birthdayRewardId) {
    validateBirthdayReward(extras.birthdayRewardId, now);
    const reward = evaluateBirthdayDessertDiscount(lines, promoContext);
    if (!reward.ok) throw new ApiError('invalid_reward', reward.message);
    birthdayRewardId = extras.birthdayRewardId;
    birthdayDiscount = Math.min(reward.discount, Math.max(0, subtotal - promoDiscount));
    birthdayLabel = reward.label;
  }

  const discount = promoDiscount + birthdayDiscount;
  const discountLabel = [promoLabel, birthdayLabel].filter(Boolean).join(' + ') || undefined;
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round(taxable * TAX_RATE);
  const total = taxable + tax + tipCents;

  const quote: OrderQuote = {
    lines,
    subtotal,
    discount,
    promoDiscount,
    birthdayDiscount,
    tax,
    tip: tipCents,
    total,
    taxRate: TAX_RATE,
  };
  if (promoCode) quote.promoCode = promoCode;
  if (birthdayRewardId) quote.birthdayRewardId = birthdayRewardId;
  if (discountLabel) quote.discountLabel = discountLabel;
  return quote;
}

/* -------------------------------------------------------------------------- */
/*  Public API — every function is async and typed.                           */
/* -------------------------------------------------------------------------- */

/** Menu categories, items, and modifier groups. Tax is not included here. */
export async function getMenu(): Promise<MenuResponse> {
  await wait(90);
  const categoryOrder = new Map(
    [...seed.categories].sort((a, b) => a.sortOrder - b.sortOrder).map((category, index) => [category.id, index]),
  );
  const items = [...seed.items].sort((a, b) => {
    const categoryDelta = (categoryOrder.get(a.categoryId) ?? 0) - (categoryOrder.get(b.categoryId) ?? 0);
    if (categoryDelta !== 0) return categoryDelta;
    return seed.items.indexOf(a) - seed.items.indexOf(b);
  });
  return {
    categories: clone([...seed.categories].sort((a, b) => a.sortOrder - b.sortOrder)),
    items: clone(items.map(withItemPhoto)),
    modifierGroups: clone(seed.modifierGroups),
  };
}

/** A single menu item with its category and fully expanded modifier groups. */
export async function getItem(id: string): Promise<ItemDetail> {
  await wait(80);
  const item = itemsById.get(id);
  if (!item) {
    throw new ApiError('not_found', "We couldn't find that item on the menu.");
  }
  const category = categoriesById.get(item.categoryId);
  if (!category) {
    throw new ApiError('not_found', "We couldn't find that item's menu section.");
  }
  const modifierGroups = item.modifierGroupIds
    .map((groupId) => modifierGroupsById.get(groupId))
    .filter((group): group is ModifierGroup => Boolean(group));
  return {
    item: clone(withItemPhoto(item)),
    category: clone(category),
    modifierGroups: clone(modifierGroups),
  };
}

/** Current offers, soonest expiry first. */
export async function getOffers(): Promise<Offer[]> {
  await wait(90);
  return clone(
    [...seed.offers]
      .map((offer) => ({ ...offer, imageUrl: offerPhoto(offer.id) || offer.imageUrl || '' }))
      .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt)),
  );
}

/** Signed-in guest profile, or `null` when signed out / after account deletion. */
export async function getProfile(): Promise<Profile | null> {
  await wait(90);
  if (GUEST_AUTH_ENABLED) {
    let profile: Profile | null = null;
    try {
      profile = await getAuthProfile();
    } catch {
      profile = null;
    }
    if (!profile) {
      writeStorage(STORAGE_KEYS.session, 'signed_out');
      return null;
    }
    // Mirror the Supabase profile into existing storage-backed helpers
    // (birthday reward, local mock guards) without changing the demo path.
    writeStorage(STORAGE_KEYS.profile, profile);
    writeStorage(STORAGE_KEYS.session, 'signed_in');
    return clone(profile);
  }
  if (!isSignedIn()) return null;
  return clone(getStoredProfile() ?? seed.profile);
}

/**
 * Returns the signed-in account's birthday reward state, issuing the opaque
 * account-bound reward token for the current year on first read.
 * Backend: issue/redeem reward server-side and enforce one redemption per
 * calendar year per account (never derive a code from the birthday).
 */
export async function getBirthdayReward(now = new Date()): Promise<BirthdayReward | null> {
  await wait(80);
  const profile = await getProfile();
  if (!profile) return null;
  if (!profile.birthday) return null;
  const record = ensureBirthdayRewardRecord(profile, now);
  if (!record) return null;
  const [, month] = profile.birthday.split('-').map(Number);
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(
    new Date(2000, month - 1, 1),
  );
  const active = birthdayMonthActive(profile, now) && !record.redeemedAt;
  return {
    rewardId: record.rewardId,
    year: record.year,
    active,
    redeemed: Boolean(record.redeemedAt),
    redeemedAt: record.redeemedAt,
    birthday: profile.birthday,
    monthName,
  };
}

/** Patch the signed-in guest's profile. Returns the saved profile. */
export async function updateProfile(patch: ProfileUpdate): Promise<Profile> {
  await wait(220);
  if (GUEST_AUTH_ENABLED) {
    if (patch.firstName !== undefined) {
      const firstName = patch.firstName.trim();
      if (firstName.length < 1 || firstName.length > 60) {
        throw new ApiError('invalid_input', 'Enter your first name.');
      }
    }
    if (patch.email !== undefined) assertValidEmail(patch.email);
    if (patch.phone !== undefined) assertValidPhone(patch.phone);
    if (patch.birthday !== undefined) assertValidBirthday(patch.birthday.trim());
    if (patch.marketingOptIn !== undefined && typeof patch.marketingOptIn !== 'boolean') {
      throw new ApiError('invalid_input', 'Notification preference must be on or off.');
    }
    const updated = await authUpdateProfile(patch);
    writeStorage(STORAGE_KEYS.profile, updated);
    writeStorage(STORAGE_KEYS.session, 'signed_in');
    return clone(updated);
  }
  if (!isSignedIn()) {
    throw new ApiError('unauthorized', 'Sign in to update your profile.');
  }
  const current = getStoredProfile() ?? clone(seed.profile);
  const next: Profile = { ...current };

  if (patch.firstName !== undefined) {
    const firstName = patch.firstName.trim();
    if (firstName.length < 1 || firstName.length > 60) {
      throw new ApiError('invalid_input', 'Enter your first name.');
    }
    next.firstName = firstName;
  }
  if (patch.email !== undefined) {
    assertValidEmail(patch.email);
    next.email = patch.email.trim();
  }
  if (patch.phone !== undefined) {
    assertValidPhone(patch.phone);
    next.phone = patch.phone.trim();
  }
  if (patch.birthday !== undefined) {
    assertValidBirthday(patch.birthday.trim());
    next.birthday = patch.birthday.trim();
  }
  if (patch.marketingOptIn !== undefined) {
    if (typeof patch.marketingOptIn !== 'boolean') {
      throw new ApiError('invalid_input', 'Notification preference must be on or off.');
    }
    next.marketingOptIn = patch.marketingOptIn;
  }

  writeStorage(STORAGE_KEYS.profile, next);
  return clone(next);
}

/** Local order history, newest first. Empty after account deletion. */
export async function getOrderHistory(): Promise<Order[]> {
  await wait(120);
  const orders = loadOrders(true);
  return clone([...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}

/** One order by id. Demo orders progress through kitchen statuses while polled. */
export async function getOrder(id: string): Promise<Order> {
  await wait(100);
  const orders = loadOrders(true);
  const order = orders.find((candidate) => candidate.id === id);
  if (!order) {
    throw new ApiError('not_found', "We couldn't find that order.");
  }
  return clone(order);
}

/**
 * Recalculates an order from menu data: validates items, availability,
 * modifiers/pizza selections, promo rules, and birthday reward eligibility,
 * then returns lines plus subtotal, discount, tax, tip, and total (all cents).
 * `tip` is in cents. Discount is applied before tax.
 */
export async function quoteOrder(
  cart: Cart,
  tip = 0,
  promoCode?: string,
  birthdayRewardId?: string,
): Promise<OrderQuote> {
  await wait(120);
  return quoteCartSync(cart, tip, { promoCode, birthdayRewardId });
}

/**
 * Places a pickup order. Validates and prices the cart, checks a non-empty
 * payment token, validates the pickup timestamp against America/New_York
 * opening hours (last order 30 minutes before close), and applies/redeems any
 * promo code or opaque birthday reward. Returns the created Order.
 */
export async function submitOrder(
  cart: Cart,
  pickupTime: string,
  tip: number,
  paymentToken: string,
  promoCode?: string,
  birthdayRewardId?: string,
): Promise<Order> {
  if (typeof paymentToken !== 'string' || paymentToken.trim() === '') {
    throw new ApiError('payment_required', 'Payment details are missing. Please try again.');
  }
  const now = new Date();
  const pickup = new Date(pickupTime);
  const pickupCheck = validatePickupTime(pickupTime, now);
  if (!pickupCheck.ok) {
    throw new ApiError('invalid_pickup_time', pickupCheck.message ?? 'Choose a valid pickup time.');
  }

  const quote = quoteCartSync(cart, tip, { promoCode, birthdayRewardId, now });
  if (quote.lines.length === 0 || quote.subtotal <= 0) {
    throw new ApiError('invalid_cart', 'Your order is empty.');
  }

  if (birthdayRewardId) {
    // Validate once more before consuming the once-per-year reward.
    redeemBirthdayReward(birthdayRewardId, now);
  }

  await wait(450);
  const orders = loadOrders(false);
  const order: Order = {
    id: nextOrderId(orders),
    items: quote.lines,
    subtotal: quote.subtotal,
    tax: quote.tax,
    tip: quote.tip,
    total: quote.total,
    pickupTime: pickup.toISOString(),
    status: 'received',
    createdAt: new Date().toISOString(),
  };
  if (quote.discount > 0) order.discount = quote.discount;
  if (quote.promoCode) order.promoCode = quote.promoCode;
  if (quote.promoDiscount > 0) order.promoDiscount = quote.promoDiscount;
  if (quote.birthdayDiscount > 0) order.birthdayDiscount = quote.birthdayDiscount;
  if (quote.discountLabel) order.discountLabel = quote.discountLabel;

  saveOrders([order, ...orders]);
  const liveIds = readLiveOrderIds();
  if (!liveIds.includes(order.id)) writeLiveOrderIds([...liveIds, order.id]);
  return clone(order);
}

/**
 * Mock one-time-code sign in. Any 6-digit code is accepted; a real backend
 * should request/verify the code through Supabase Auth or Twilio Verify.
 */
export async function signIn(input: SignInInput): Promise<Profile> {
  await wait(320);
  if (!/^\d{6}$/.test(input.code.trim())) {
    throw new ApiError('invalid_input', 'Enter the 6-digit code.');
  }

  const storedProfile = getStoredProfile();
  let nextProfile: Profile | null = null;

  if (input.channel === 'email') {
    assertValidEmail(input.email);
    const email = normalizeEmail(input.email);
    if (storedProfile && normalizeEmail(storedProfile.email) === email) {
      nextProfile = storedProfile;
    } else {
      // A fresh identifier (including after account deletion) never inherits
      // old birthday or marketing preferences.
      const localPart = email.split('@')[0] ?? '';
      const token = localPart.split(/[._-]+/).find(Boolean) ?? '';
      const guessedName = token ? token.charAt(0).toUpperCase() + token.slice(1, 20) : '';
      nextProfile = {
        id: `guest-${Date.now().toString(36)}`,
        firstName: guessedName || 'Friend',
        phone: '',
        email,
        birthday: '',
        marketingOptIn: false,
      };
    }
  } else {
    assertValidPhone(input.phone);
    const digits = phoneDigits(input.phone);
    if (storedProfile && storedProfile.phone && phoneDigits(storedProfile.phone) === digits) {
      nextProfile = storedProfile;
    } else {
      nextProfile = {
        id: `guest-${Date.now().toString(36)}`,
        firstName: 'Friend',
        phone: input.phone.trim(),
        email: '',
        birthday: '',
        marketingOptIn: false,
      };
    }
  }

  writeStorage(STORAGE_KEYS.profile, nextProfile);
  writeStorage(STORAGE_KEYS.session, 'signed_in');
  return clone(nextProfile);
}

/** Signs the guest out locally (or through Supabase Auth when enabled). */
export async function signOut(): Promise<void> {
  await wait(160);
  if (GUEST_AUTH_ENABLED) {
    await authSignOut();
    writeStorage(STORAGE_KEYS.session, 'signed_out');
    return;
  }
  // Preserve the demo profile on first sign-out so signing back in restores it.
  if (isSignedIn() && !getStoredProfile()) {
    writeStorage(STORAGE_KEYS.profile, clone(seed.profile));
  }
  writeStorage(STORAGE_KEYS.session, 'signed_out');
}

/**
 * Deletes the guest's profile, birthday, notification preference, birthday
 * reward state, and local order history, then signs out. In production this
 * must also delete the server-side account and revoke sessions.
 */
export async function deleteAccount(): Promise<void> {
  await wait(320);
  if (GUEST_AUTH_ENABLED) {
    try {
      await authSignOut();
    } catch {
      // Still clear local demo state if Supabase sign-out fails.
    }
  }
  removeStorage(STORAGE_KEYS.profile);
  removeStorage(STORAGE_KEYS.birthdayRewards);
  saveOrders([]);
  removeStorage(STORAGE_KEYS.liveOrders);
  writeStorage(STORAGE_KEYS.session, 'signed_out');
}

// Re-exported for callers that build pizza summaries from menu data.
export { PIZZA_TOPPINGS };
