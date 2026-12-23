# Laurino's Guest

Guest-facing pickup ordering app for **Laurino's Tavern** in Brewster, MA. Fast, thumb-friendly, and built to reorder a usual in one tap.

- **Stack:** Vite + React + TypeScript + Tailwind CSS v4, React Router, `vite-plugin-pwa`
- **Client-only demo:** static build in `dist/`; test payments only, no real orders, no backend, no database schema, no edge functions. See [Backend needs for go-live](#backend-needs-for-go-live).
- **Data boundary:** every read/write goes through [`src/lib/api.ts`](src/lib/api.ts). The mock implementation reads `src/data/seed.json` and keeps mutable demo state in `localStorage`, so the internals can be replaced with Supabase/Clover calls without touching the UI.
- **Mobile-first:** screens are a centered 480px column on desktop, ready to wrap with Capacitor.

## Run it

Requires Node `^20.19.0 || >=22.12.0`.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + static build + service worker into dist/
npm run preview   # serve dist/ (PWA installable)
npm run typecheck
```

The app uses `BrowserRouter`. A static host should rewrite unknown paths to `/index.html`; the generated service worker already falls back to `index.html` for offline navigations.

## Routes

| Route | Screen |
| --- | --- |
| `/` | Home: greeting, big "Order again" ticket (one tap → checkout), offers carousel, "Start an order" |
| `/menu` | Menu: sticky horizontal category tabs, item cards, quick add for items with no required choices |
| `/menu/:itemId` | Item detail: photo, photo disclaimer, modifiers with min/max, quantity, special instructions; the 9 pizzas use the two-step builder (size, then Whole/Left/Right toppings with a live pizza preview); market-price items show "Market price — call to order" and cannot be added |
| `/cart` | Cart: edit quantities, remove, subtotal |
| `/checkout` | Demo banner, America/New_York pickup times within open hours (or "Opens at …" + next open day), birthday reward, promo code box, tip, empty `#payment-form` mount point, totals with discount before tax from `quoteOrder()`, Place order |
| `/orders/:orderId` | Four-step status progress (Received → In kitchen → Ready → Picked up) |
| `/offers` | Offers list and birthday reward card |
| `/account` | One-time-code sign in (email or phone, mocked), profile, notification opt-out/in, order history, Delete my account flow |

Bottom tabs: Home, Menu, Offers, Account. A floating "View order" pill with item count appears when the cart has items. The cart persists in `localStorage` under `laurinos.cart.v1`.

## Brand

Defined as Tailwind theme tokens in `src/index.css`:

- Only five colors: Harbor Navy `#3A5666`, Brass Gold `#C4A76C`, Sea Salt Cream `#FAFAF7`, Driftwood Greige `#C0AB9A`, Dune Taupe `#958A7B`
- No other UI colors, no red/orange/teal/pink accents, and no gradients anywhere — flat fills only (including buttons, hero backgrounds, accent bars, and image fallback cards).
- Fonts bundled locally with `@fontsource`: **Caveat Brush** for the "Laurino's" wordmark, **Playfair Display** for headings and prices, **Lato** for everything else. The gold, letter-spaced `TAVERN` sits under the wordmark.
- Flat color fills only; no gradients and no red UI. (Stock food photography may contain natural reds such as tomato sauce.)

## `src/lib/api.ts` contract

Every function is `async` and typed. All money values are integer **cents**. Errors are thrown as `ApiError` with a `code`.

### Data shapes

```ts
Category     { id, name, sortOrder }
Modifier     { id, name, price }                              // price = delta in cents
ModifierGroup{ id, name, minRequired, maxAllowed, modifiers[] }
Item         { id, categoryId, name, description, price, imageUrl, available, modifierGroupIds[], pizza? }
             // price: number | null — null means market price ("MP") and is never orderable
             // pizza: { includedToppings: string[] } for the 9 build-your-own pizzas
OrderStatus  'received' | 'in_kitchen' | 'ready' | 'picked_up'
OrderLine    { itemId, name, imageUrl, quantity, basePrice, unitPrice, lineTotal, modifiers[], specialInstructions?, pizza? }
PizzaSelection { size: 'small' | 'large', placements: Record<toppingId, 'whole'|'left'|'right'>, extraCheese, glutenFree }
Order        { id, items[], subtotal, discount?, promoCode?, promoDiscount?, birthdayDiscount?, discountLabel?,
               tax, tip, total, pickupTime, status, createdAt }  // ISO timestamps
Offer        { id, title, description, imageUrl, expiresAt, code }
Profile      { id, firstName, phone, email, birthday, marketingOptIn }  // birthday = YYYY-MM-DD or ''
BirthdayReward { rewardId, year, active, redeemed, redeemedAt, birthday, monthName }
               // rewardId is an opaque account-bound token, never derived from the birthday
```

Cart request shape sent to the API (prices are **not** trusted from the client):

```ts
Cart {
  items: {
    itemId, quantity, modifierIds: string[], specialInstructions?: string,
    pizza?: PizzaSelection
  }[]
}
```

### Functions

| Function | Signature | Returns / expects back |
| --- | --- | --- |
| `getMenu` | `(): Promise<MenuResponse>` | `{ categories, items, modifierGroups }`. Categories sorted by `sortOrder`; items in category/menu order; modifier groups fully expanded. Photos come from `src/data/photos.ts`. |
| `getItem` | `(id: string): Promise<ItemDetail>` | `{ item, category, modifierGroups }` for the item. Throws `not_found` if missing. |
| `getOffers` | `(): Promise<Offer[]>` | Current offers sorted by soonest `expiresAt` (ISO 8601). |
| `getProfile` | `(): Promise<Profile \| null>` | Signed-in guest profile, or `null` when signed out / after account deletion. |
| `getBirthdayReward` | `(now?: Date): Promise<BirthdayReward \| null>` | Signed-in account's birthday reward state for the current year; issues an opaque random `rewardId` once per account/year. `null` when signed out or no birthday. Backend must issue and verify this server-side. |
| `updateProfile` | `(patch: ProfileUpdate): Promise<Profile>` | `ProfileUpdate` is a partial of `firstName`, `phone`, `email`, `birthday`, `marketingOptIn`; returns the saved `Profile`. Throws `unauthorized` if signed out, `invalid_input` for bad values. |
| `getOrderHistory` | `(): Promise<Order[]>` | All local orders, newest `createdAt` first. Empty after account deletion. |
| `getOrder` | `(id: string): Promise<Order>` | One `Order` with current `status`. Throws `not_found` if missing. |
| `quoteOrder` | `(cart: Cart, tip = 0, promoCode?: string, birthdayRewardId?: string): Promise<OrderQuote>` | Validates cart/pizza/promo/reward rules and returns `{ lines, subtotal, discount, promoCode?, promoDiscount, birthdayRewardId?, birthdayDiscount, discountLabel?, tax, tip, total, taxRate }`. Tax rate comes from `src/config/tax.ts`; discount is applied before tax: `tax = Math.round(Math.max(0, subtotal - discount) * TAX_RATE)`; `total = subtotal - discount + tax + tip`. |
| `submitOrder` | `(cart: Cart, pickupTime: string, tip: number, paymentToken: string, promoCode?: string, birthdayRewardId?: string): Promise<Order>` | Revalidates the cart/promo/reward, checks a non-empty `paymentToken`, validates `pickupTime` against America/New_York open hours and the last-order-30-minutes-before-close rule from `src/config/hours.ts`, marks a used birthday reward redeemed (once per year), creates the order with `status: 'received'`, and returns it. The mock never stores the payment token. |
| `signIn` | `(input: SignInInput): Promise<Profile>` | `SignInInput` is `{ channel: 'email', email, code }` or `{ channel: 'phone', phone, code }`. Mock accepts any 6-digit code. Returns the matching saved profile, or a fresh profile with empty birthday and marketing off. Throws `invalid_input`. |
| `signOut` | `(): Promise<void>` | Marks the session signed out. Keeps the local profile (for later sign-in) and local order history. |
| `deleteAccount` | `(): Promise<void>` | Removes the profile, birthday, notification preference, birthday reward state and local order history, then signs out. A real backend must also delete the server-side account and revoke sessions. |

`ApiError.code` values: `invalid_input`, `invalid_cart`, `invalid_modifiers`, `item_unavailable`, `invalid_pickup_time`, `payment_required`, `invalid_promo`, `invalid_reward`, `unauthorized`, `not_found`.

### Config and data files

| File | What it controls |
| --- | --- |
| `src/config/tax.ts` | `TAX_RATE` and tax label — single source for quote/order tax |
| `src/config/hours.ts` | `OPEN_HOURS`, `CLOSED_DAYS`, `TIME_ZONE` (`America/New_York`), last-order minutes before close, pickup horizon — clear placeholders to fill in before launch |
| `src/config/pizza.ts` | 26 toppings, max per half (`6`), topping prices (small `$1`, large `$2`), extra cheese (small `$5`, large `$8`), gluten-free (`$7`), `HALF_TOPPING_SAME_PRICE` (`true`) |
| `src/config/promos.ts` | Promo code expiry, valid days, valid NY times, and day/time error phrasing |
| `src/data/photos.ts` | All menu and offer photo URLs — swap a photo by editing one line |
| `src/lib/pickup.ts` | America/New_York slot generation and pickup validation used by UI + API |
| `src/lib/promos.ts` | Promo discount math and required-item validation |
| `src/lib/pizza.ts` | Pizza placement validation, pricing, and `Left: … / Right: …` summaries |

### Validation rules enforced by `quoteOrder` / `submitOrder`

- Item must exist, be `available`, and not be market price (`price === null` → `item_unavailable`).
- `quantity` is an integer from 1 to 20 (`MAX_QUANTITY`).
- Every selected modifier must belong to one of the item's modifier groups, selected at most once.
- Each group's selected count must satisfy `minRequired ≤ count ≤ maxAllowed` (`invalid_modifiers`). Fountain soda requires one flavor from its required group.
- `specialInstructions` is trimmed and limited to 240 characters (`MAX_SPECIAL_INSTRUCTIONS`).
- `tip` is a non-negative number of cents; zero is allowed.
- **Pizzas:** size is required; topping IDs must be from the 26-topping list; placements are `whole` / `left` / `right`; max 6 toppings per half with a whole topping counting toward both halves; included specialty toppings are free and removable with no refund; added toppings are charged from `src/config/pizza.ts`; extra cheese and gluten-free are charged by size; half toppings follow `HALF_TOPPING_SAME_PRICE`.
- **Promo codes:** must exist, not be expired, be used on a valid NY weekday/time, and the cart must contain the required/relevant items (e.g. large pizza for PIZZA15, chowder cup + sandwich for LUNCH16, two entrees + Cookie Skillet for SWEETSKILLET). `invalid_promo` describes the failed rule.
- **Birthday reward:** requires a signed-in account, birthday month, opaque token matching the account/year, not redeemed this year, and at least one dessert in the cart. Redeemed atomically on `submitOrder`; reusing it throws `invalid_reward`.
- **Pickup times:** ISO timestamp must be in the future, within 7 days, on an open day, during open hours in America/New_York, and no later than 30 minutes before close. `invalid_pickup_time` explains the failure.
- A two-price menu item is modeled as a base price plus a required single-choice modifier group (e.g. Garlic Bread `$9` + `With Cheese +$2`; pizzas `Small +$0` / `Large +$7|$12|$13`).

### Wiring the real backend

Replace only the function bodies/implementation details in `src/lib/api.ts`; keep the exported types, function names, and error behavior.

1. **Menu / modifiers:** map Clover categories, items, and modifier groups into the shapes above. Map Clover market-price items to `price: null`. Keep item ids stable; `imageUrl` can point at `/menu/<item-id>.jpg` or a CDN URL.
2. **Pricing:** never trust prices or totals from the client. Recompute lines, pizza extras, discounts (promo + birthday, applied before tax), tax using `src/config/tax.ts`, tip, and total on the server using Clover menu data and the same config values (`src/config/pizza.ts`).
3. **Payments:** mount the Clover card form into the empty `<div id="payment-form">` on Checkout and pass the resulting token as `paymentToken` to `submitOrder`. Never store or log the token. Demo checkout passes `mock_payment_token`.
4. **Pickup times:** the UI sends ISO timestamps generated only within open hours in `America/New_York`. ASAP is now + 20 minutes when it fits before last order; scheduled slots are 15 minutes apart up to 30 minutes before close, spanning the next open days when closed. Validate every timestamp against the same `src/config/hours.ts` hours server-side (including DST).
5. **Status:** the mock advances newly submitted orders on a short demo timer (`received` < 12s, `in_kitchen` 12–30s, `ready` 30–48s, `picked_up` after 48s), and the status screen polls every 4 seconds. Replace with the real order status feed (`received`, `in_kitchen`, `ready`, `picked_up`).
6. **Auth / one-time code:** the UI collects an email or phone and a 6-digit code. A real sign-in should request/verify an OTP (e.g. Supabase Auth or Twilio Verify) before returning a `Profile`. `getProfile()` returns `null` when unauthenticated so Account shows the sign-in panel.
7. **Account deletion:** remove all server-side profile data, marketing preference, birthday reward state, order history references, and active sessions. The local `deleteAccount()` mock also clears its `localStorage` keys, and the Account screen empties the local cart.
8. **Promo codes:** enforce code existence, expiry, NY valid days/times, and required/relevant items server-side; compute the discount on the subtotal before tax and reject invalid codes.
9. **Birthday reward:** issue an opaque, random, account-bound reward token for the account's birthday month/year (never derived from the birthday date), verify the signed-in account, and redeem atomically at most once per calendar year.
10. **Pizza builder:** validate size, topping IDs, Whole/Left/Right placements, max 6 per half (whole counts both), included specialty toppings (free, removable with no refund), added topping pricing, extra cheese/gluten-free pricing, and carry the selections on the order line so cart/order/status/reorder show `Left: … / Right: …`.
11. **Demo flags:** turn off the demo banner/mock payment token and switch to live Clover payments, real order persistence, status updates/webhooks, and kitchen notifications when going live.

## Backend needs for go-live

The app is currently a frontend demo: **test payments only, no real orders**. Before launch the backend must provide and enforce:

1. **Accounts & auth**
   - Email/phone one-time-code sign-in (e.g. Supabase Auth / Twilio Verify), secure sessions, sign-out, session revocation.
   - Server-side profile storage for name, phone, email, birthday (month/day), and marketing opt-in.
   - Full account deletion (profile, marketing preference, birthday reward history, sessions, and order references) with confirmation/audit.
2. **Menu & catalog (Clover sync)**
   - Categories, items, descriptions, prices, availability, market-price items (`price: null`), modifier groups and min/max rules.
   - Pizza metadata: all 26 topping IDs, included toppings for each of the 9 specialty pizzas, size deltas, topping/extra-cheese/gluten-free pricing, and the half-topping price rule (config values must match `src/config/pizza.ts`).
   - Fountain soda required flavor group (min 1/max 1) enforced on the server.
   - Photo URLs (centralize or serve from `src/data/photos.ts` / CDN) and the photo illustration disclaimer/own-photo workflow.
3. **Pricing, tax & quotes**
   - Recompute every line from server menu data; never accept client prices/totals.
   - Pizza pricing and placement validation (max 6 per half; whole counts both; included toppings free even if removed; no refund on removals).
   - Tax rate configuration (`src/config/tax.ts`) applied after discounts.
   - Tip handling, promo discount before tax, birthday discount, combined discount capping, and itemized quote response (`subtotal`, `discount`/`promoDiscount`/`birthdayDiscount`, `tax`, `tip`, `total`).
   - Server-side validation of all cart requests with consistent error codes (`invalid_modifiers`, `invalid_promo`, `invalid_reward`, `invalid_pickup_time`, etc.).
4. **Pickup hours & scheduling**
   - Authoritative `OPEN_HOURS`, `CLOSED_DAYS`, timezone `America/New_York`, and last-order-30-minutes-before-close rule from `src/config/hours.ts` (with DST-safe timezone conversion).
   - Reject past/out-of-hours/closed-day/horizon-expired pickup timestamps on submit.
   - Optional capacity/slot throttling per 15-minute interval; return "Opens at …" next-open-day data to clients.
   - Admin/config way to update hours and closed days without shipping code.
5. **Promo codes & birthday rewards**
   - Promo code store with expiry, valid days/times in America/New_York, required/relevant item rules, usage limits, and server-side discount calculation.
   - Birthday reward issuance: opaque random, account-bound token per account/year (not derived from birthday), active only in birthday month, one redemption per calendar year, atomic redemption on order submission, and audit/history. Client must only receive the opaque token, never a guessable code.
   - Decide and enforce stacking rules between promo codes and birthday rewards.
6. **Orders & payments**
   - Clover (or chosen processor) hosted/tokenized payment form mounted at `#payment-form`; tokenize client-side, never store/log card data; support authorization/capture, failures, retries, idempotency keys, and refunds.
   - Persistent orders with line-level pizza selections (`Whole/Left/Right` placements, extra cheese, gluten-free), promo/birthday discount fields, pickup time, tip, tax, totals, status, and timestamps.
   - Real order status feed/webhooks (`received`, `in_kitchen`, `ready`, `picked_up`), kitchen notifications/printing, order lookup, guest order history, and reorder payloads that preserve pizza selections.
   - Remove demo behavior (`mock_payment_token`, timed mock status, Demo banner) and switch to live keys.
7. **Operational requirements**
   - Rate limiting/abuse protection on auth, promo, and order endpoints; input validation on every boundary.
   - Structured logging/observability (error codes, order/payment events, no secrets or card data).
   - Secrets management, least-privilege DB/API credentials, backups, and tax/PCI compliance review.
   - Config/feature flags for menu availability, hours, tax, promo rules, and photo updates; legal/licensing review of food photos and privacy policy/terms for accounts and marketing opt-in.

### Mock persistence keys (`localStorage`)

| Key | Purpose |
| --- | --- |
| `laurinos.profile.v1` | Saved profile override (removed on delete) |
| `laurinos.orders.v1` | Local orders (empty array after delete) |
| `laurinos.session.v1` | `"signed_in"` / `"signed_out"` (first run defaults to seeded demo guest, Nora) |
| `laurinos.live-orders.v1` | Ids of demo orders that auto-advance status |
| `laurinos.birthday-rewards.v1` | Opaque account/year birthday reward state (removed on delete) |
| `laurinos.cart.v1` | Cart lines managed by `src/context/CartContext.tsx` |

Seed demo guest: Nora Whitfield, birthday December 18 (so the birthday reward is active in December), with two past orders. To reset the demo, clear the `laurinos.*` keys in `localStorage`.

## Seed data notes

- **Appetizers, Soups & Salads, Handhelds, Sandwiches & More, Fried Plates:** built from the supplied Laurino's menu with the supplied names, prices, descriptions, required choices, and optional add-ons. "Market price" items are stored with `price: null` and are not orderable online.
- **Entrees, Pizzas, Sides:** filled from the live menu at `laurinostavern.com` because the supplied list ended at "Lobster Mac". Two-price pizzas and Eggplant or Chicken Parmesan use required size/protein modifier groups. The duplicate "Fries" entry under Sides was omitted because Fries already appears under Appetizers.
- **Desserts and Drinks:** not present in the supplied (truncated) list or the site scrape. They are draft seed items — Lava Cake, Cheesecake, Cookie Skillet, plus a short drinks list — purely to complete the menu structure. Replace them in `src/data/seed.json` when the real list is available.
- **Offers, profile, and past orders:** sample data for the demo.

## Photos

All food photo URLs live in one place: [`src/data/photos.ts`](src/data/photos.ts) (`MENU_PHOTOS` and `OFFER_PHOTOS`). `src/lib/api.ts` reads from there for menu, item detail, offers, and new order lines — swap a photo by changing its URL in that file only.

- Local files: `public/menu/<item-id>.jpg` (63 menu items, including hot tea, iced tea, and bottled water) and `public/offers/<offer-id>.jpg` (3 offers).
- Placeholders are free-license photos: **Pexels** (Pexels License), **Wikimedia Commons** files (CC0 / CC BY / CC BY-SA), and **BudgetPixel** (CC BY 4.0), with attribution/details in `public/menu/credits.json`.
- Replaced to match descriptions: Lobster Roll (lobster meat in split-top bun), Italian Ground Sausage (sausage grinder with melted cheese/marinara), Fish Sandwich (fried fish on brioche bun), BLT (on a sub roll), Sliced Meatball (meatballs in red sauce with cheese), Wedge Salad (iceberg wedge), Vegetarian Pizza (round), Lava Cake (molten center), Cheesecake (slice), Cookie Skillet (cookie in skillet), plus Iced Tea, Bottled Water, and Hot Tea.
- The menu page and every item detail page show: “Photos are for illustration. Our own are coming soon.”
- Missing or broken images still fall back to a flat cream card with the item name (no gradients).

## PWA / Capacitor

- `vite-plugin-pwa` generates `manifest.webmanifest`, `sw.js`, and `registerSW.js`; the app shell, fonts, styles, and scripts are precached, and `/menu/*` + `/offers/*` photos are cached at runtime with `CacheFirst`.
- Icons live in `public/icons/` (`192`, `512`, maskable `512`) plus `apple-touch-icon.png`, `favicon.svg`, and `favicon-32.png`.
- `npm run build` outputs static files to `dist/` for Capacitor (`npx cap add ios` / `android` later). Persisted state and cart are asynchronous, storage-backed, and API calls are all client-side promises.
