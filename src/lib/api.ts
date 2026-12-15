import seedJson from '../data/seed.json';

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
}

export interface Order {
  id: string;
  items: OrderLine[];
  subtotal: number;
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
}

export interface Cart {
  items: CartItemRequest[];
}

export interface OrderQuote {
  lines: OrderLine[];
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  /** 0.0625 for the 6.25% Massachusetts meals tax. */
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

export const TAX_RATE = 0.0625;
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
  const orders = stored ?? clone(seed.orders);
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

function quoteCartSync(cart: Cart, tip = 0): OrderQuote {
  if (!cart || !Array.isArray(cart.items)) {
    throw new ApiError('invalid_cart', 'Your order could not be read. Please start again.');
  }
  if (!Number.isFinite(tip) || tip < 0) {
    throw new ApiError('invalid_input', 'Tip must be zero or more.');
  }
  const tipCents = Math.round(tip);

  if (cart.items.length === 0) {
    return { lines: [], subtotal: 0, tax: 0, tip: 0, total: 0, taxRate: TAX_RATE };
  }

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

    const modifierIds = Array.isArray(line.modifierIds) ? line.modifierIds : [];
    const selectedIds = new Set(modifierIds);
    if (selectedIds.size !== modifierIds.length) {
      throw new ApiError('invalid_modifiers', `${item.name}: each option can only be selected once.`);
    }

    const validModifierIds = new Set<string>();
    for (const groupId of item.modifierGroupIds) {
      const group = modifierGroupsById.get(groupId);
      if (!group) continue;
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

    const modifiers: SelectedModifier[] = [];
    for (const groupId of item.modifierGroupIds) {
      const group = modifierGroupsById.get(groupId);
      if (!group) continue;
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

    const specialInstructions =
      typeof line.specialInstructions === 'string' ? line.specialInstructions.trim() : '';
    if (specialInstructions.length > MAX_SPECIAL_INSTRUCTIONS) {
      throw new ApiError(
        'invalid_cart',
        `Special instructions for ${item.name} are limited to ${MAX_SPECIAL_INSTRUCTIONS} characters.`,
      );
    }

    const unitPrice = item.price + modifiers.reduce((sum, modifier) => sum + modifier.price, 0);
    const orderLine: OrderLine = {
      itemId: item.id,
      name: item.name,
      imageUrl: item.imageUrl,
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
  const tax = Math.round(subtotal * TAX_RATE);
  const total = subtotal + tax + tipCents;
  return { lines, subtotal, tax, tip: tipCents, total, taxRate: TAX_RATE };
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
    items: clone(items),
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
    item: clone(item),
    category: clone(category),
    modifierGroups: clone(modifierGroups),
  };
}

/** Current offers, soonest expiry first. */
export async function getOffers(): Promise<Offer[]> {
  await wait(90);
  return clone([...seed.offers].sort((a, b) => a.expiresAt.localeCompare(b.expiresAt)));
}

/** Signed-in guest profile, or `null` when signed out / after account deletion. */
export async function getProfile(): Promise<Profile | null> {
  await wait(90);
  if (!isSignedIn()) return null;
  return clone(getStoredProfile() ?? seed.profile);
}

/** Patch the signed-in guest's profile. Returns the saved profile. */
export async function updateProfile(patch: ProfileUpdate): Promise<Profile> {
  await wait(220);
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
 * modifier minimums/maximums, then returns lines plus subtotal, 6.25% tax,
 * tip, and total (all cents). `tip` is in cents and optional.
 */
export async function quoteOrder(cart: Cart, tip = 0): Promise<OrderQuote> {
  await wait(120);
  return quoteCartSync(cart, tip);
}

/**
 * Places a pickup order. Validate and price the cart through quoteOrder, then
 * create the order. `pickupTime` is an ISO timestamp; `tip` is cents;
 * `paymentToken` is a non-empty token from the Clover payment form (never
 * stored on the order in this mock). Returns the created Order.
 */
export async function submitOrder(
  cart: Cart,
  pickupTime: string,
  tip: number,
  paymentToken: string,
): Promise<Order> {
  if (typeof paymentToken !== 'string' || paymentToken.trim() === '') {
    throw new ApiError('payment_required', 'Payment details are missing. Please try again.');
  }
  const pickup = new Date(pickupTime);
  if (Number.isNaN(pickup.getTime())) {
    throw new ApiError('invalid_pickup_time', 'Choose a valid pickup time.');
  }
  const now = Date.now();
  if (pickup.getTime() < now - 60_000) {
    throw new ApiError('invalid_pickup_time', 'That pickup time has passed. Choose a new time.');
  }
  if (pickup.getTime() > now + 7 * 24 * 60 * 60 * 1000) {
    throw new ApiError('invalid_pickup_time', 'Pickup times can be scheduled up to 7 days ahead.');
  }

  const quote = quoteCartSync(cart, tip);
  if (quote.lines.length === 0 || quote.subtotal <= 0) {
    throw new ApiError('invalid_cart', 'Your order is empty.');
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

/** Signs the guest out locally. Profile data and local order history are kept. */
export async function signOut(): Promise<void> {
  await wait(160);
  // Preserve the demo profile on first sign-out so signing back in restores it.
  if (isSignedIn() && !getStoredProfile()) {
    writeStorage(STORAGE_KEYS.profile, clone(seed.profile));
  }
  writeStorage(STORAGE_KEYS.session, 'signed_out');
}

/**
 * Deletes the guest's profile, birthday, notification preference, and local
 * order history, then signs out. In production this must also delete the
 * server-side account and revoke sessions.
 */
export async function deleteAccount(): Promise<void> {
  await wait(320);
  removeStorage(STORAGE_KEYS.profile);
  saveOrders([]);
  removeStorage(STORAGE_KEYS.liveOrders);
  writeStorage(STORAGE_KEYS.session, 'signed_out');
}
