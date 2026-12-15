# Laurino's Guest

Guest-facing pickup ordering app for **Laurino's Tavern** in Brewster, MA. Fast, thumb-friendly, and built to reorder a usual in one tap.

- **Stack:** Vite + React + TypeScript + Tailwind CSS v4, React Router, `vite-plugin-pwa`
- **Client-only:** static build in `dist/`; no SSR, no backend, no database schema, no edge functions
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
| `/menu/:itemId` | Item detail: photo, modifiers with min/max, quantity, special instructions, Add to order; market-price items show "Market price — call to order" and cannot be added |
| `/cart` | Cart: edit quantities, remove, subtotal |
| `/checkout` | Pickup time (ASAP or 15-minute slots), tip, empty `#payment-form` mount point, totals from `quoteOrder()`, Place order |
| `/orders/:orderId` | Four-step status progress (Received → In kitchen → Ready → Picked up) |
| `/offers` | Offers list and birthday reward card |
| `/account` | One-time-code sign in (email or phone, mocked), profile, notification opt-out/in, order history, Delete my account flow |

Bottom tabs: Home, Menu, Offers, Account. A floating "View order" pill with item count appears when the cart has items. The cart persists in `localStorage` under `laurinos.cart.v1`.

## Brand

Defined as Tailwind theme tokens in `src/index.css`:

- Harbor Navy `#3A5666`, Brass Gold `#C4A76C`, Sea Salt Cream `#FAFAF7`, Driftwood Greige `#C0AB9A`, Dune Taupe `#958A7B`, Burnt Orange `#C46A20` (alerts/errors/destructive actions only)
- Fonts bundled locally with `@fontsource`: **Caveat Brush** for the "Laurino's" wordmark, **Playfair Display** for headings and prices, **Lato** for everything else. The gold, letter-spaced `TAVERN` sits under the wordmark.
- Flat color fills only; no gradients and no red UI. (Stock food photography may contain natural reds such as tomato sauce.)

## `src/lib/api.ts` contract

Every function is `async` and typed. All money values are integer **cents**. Errors are thrown as `ApiError` with a `code`.

### Data shapes

```ts
Category     { id, name, sortOrder }
Modifier     { id, name, price }                              // price = delta in cents
ModifierGroup{ id, name, minRequired, maxAllowed, modifiers[] }
Item         { id, categoryId, name, description, price, imageUrl, available, modifierGroupIds[] }
             // price: number | null — null means market price ("MP") and is never orderable
OrderStatus  'received' | 'in_kitchen' | 'ready' | 'picked_up'
OrderLine    { itemId, name, imageUrl, quantity, basePrice, unitPrice, lineTotal, modifiers[], specialInstructions? }
Order        { id, items[], subtotal, tax, tip, total, pickupTime, status, createdAt }  // ISO timestamps
Offer        { id, title, description, imageUrl, expiresAt, code }
Profile      { id, firstName, phone, email, birthday, marketingOptIn }  // birthday = YYYY-MM-DD or ''
```

Cart request shape sent to the API (prices are **not** trusted from the client):

```ts
Cart { items: { itemId, quantity, modifierIds: string[], specialInstructions?: string }[] }
```

### Functions

| Function | Signature | Returns / expects back |
| --- | --- | --- |
| `getMenu` | `(): Promise<MenuResponse>` | `{ categories, items, modifierGroups }`. Categories sorted by `sortOrder`; items in category/menu order; modifier groups fully expanded. |
| `getItem` | `(id: string): Promise<ItemDetail>` | `{ item, category, modifierGroups }` for the item. Throws `not_found` if missing. |
| `getOffers` | `(): Promise<Offer[]>` | Current offers sorted by soonest `expiresAt` (ISO 8601). |
| `getProfile` | `(): Promise<Profile \| null>` | Signed-in guest profile, or `null` when signed out / after account deletion. |
| `updateProfile` | `(patch: ProfileUpdate): Promise<Profile>` | `ProfileUpdate` is a partial of `firstName`, `phone`, `email`, `birthday`, `marketingOptIn`; returns the saved `Profile`. Throws `unauthorized` if signed out, `invalid_input` for bad values. |
| `getOrderHistory` | `(): Promise<Order[]>` | All local orders, newest `createdAt` first. Empty after account deletion. |
| `getOrder` | `(id: string): Promise<Order>` | One `Order` with current `status`. Throws `not_found` if missing. |
| `quoteOrder` | `(cart: Cart, tip = 0): Promise<OrderQuote>` | Validates the cart against menu data and returns `{ lines, subtotal, tax, tip, total, taxRate }`. `taxRate` is `0.0625`; `tax = Math.round(subtotal * 0.0625)`; `tip` is cents; `total = subtotal + tax + tip`. Empty cart returns zeros. |
| `submitOrder` | `(cart: Cart, pickupTime: string, tip: number, paymentToken: string): Promise<Order>` | Validates the cart via the same rules as `quoteOrder`, checks a non-empty `paymentToken` and a valid pickup timestamp (not past, at most 7 days out), creates the order with `status: 'received'`, assigns the next `LT-####` id, and returns the created `Order`. The mock never stores the payment token. |
| `signIn` | `(input: SignInInput): Promise<Profile>` | `SignInInput` is `{ channel: 'email', email, code }` or `{ channel: 'phone', phone, code }`. Mock accepts any 6-digit code. Returns the matching saved profile, or a fresh profile with empty birthday and marketing off. Throws `invalid_input`. |
| `signOut` | `(): Promise<void>` | Marks the session signed out. Keeps the local profile (for later sign-in) and local order history. |
| `deleteAccount` | `(): Promise<void>` | Removes the profile, birthday, notification preference and local order history, then signs out. A real backend must also delete the server-side account and revoke sessions. |

`ApiError.code` values: `invalid_input`, `invalid_cart`, `invalid_modifiers`, `item_unavailable`, `invalid_pickup_time`, `payment_required`, `unauthorized`, `not_found`.

### Validation rules enforced by `quoteOrder` / `submitOrder`

- Item must exist, be `available`, and not be market price (`price === null` → `item_unavailable`).
- `quantity` is an integer from 1 to 20 (`MAX_QUANTITY`).
- Every selected modifier must belong to one of the item's modifier groups, selected at most once.
- Each group's selected count must satisfy `minRequired ≤ count ≤ maxAllowed` (`invalid_modifiers`).
- `specialInstructions` is trimmed and limited to 240 characters (`MAX_SPECIAL_INSTRUCTIONS`).
- `tip` is a non-negative number of cents; zero is allowed.
- A two-price menu item is modeled as a base price plus a required single-choice modifier group (e.g. Garlic Bread `$9` + `With Cheese +$2`; pizzas `Small +$0` / `Large +$7|$12|$13`).

### Wiring the real backend

Replace only the function bodies/implementation details in `src/lib/api.ts`; keep the exported types, function names, and error behavior.

1. **Menu / modifiers:** map Clover categories, items, and modifier groups into the shapes above. Map Clover market-price items to `price: null`. Keep item ids stable; `imageUrl` can point at `/menu/<item-id>.jpg` or a CDN URL.
2. **Pricing:** never trust prices or totals from the client. Recompute lines, subtotal, 6.25% tax (`Math.round`), tip, and total on the server or in the adapter using Clover menu data.
3. **Payments:** mount the Clover card form into the empty `<div id="payment-form">` on Checkout and pass the resulting token as `paymentToken` to `submitOrder`. Never store or log the token. Demo checkout passes `mock_payment_token`.
4. **Pickup times:** the UI sends ISO timestamps. ASAP is now + 20 minutes; scheduled slots are 15 minutes apart starting on the next quarter hour at least 30 minutes out (eight slots). Validate against real tavern hours server-side.
5. **Status:** the mock advances newly submitted orders on a short demo timer (`received` < 12s, `in_kitchen` 12–30s, `ready` 30–48s, `picked_up` after 48s), and the status screen polls every 4 seconds. Replace with the real order status feed (`received`, `in_kitchen`, `ready`, `picked_up`).
6. **Auth / one-time code:** the UI collects an email or phone and a 6-digit code. A real sign-in should request/verify an OTP (e.g. Supabase Auth or Twilio Verify) before returning a `Profile`. `getProfile()` returns `null` when unauthenticated so Account shows the sign-in panel.
7. **Account deletion:** remove all server-side profile data, marketing preference, order history references, and active sessions. The local `deleteAccount()` mock also clears its `localStorage` keys, and the Account screen empties the local cart.

### Mock persistence keys (`localStorage`)

| Key | Purpose |
| --- | --- |
| `laurinos.profile.v1` | Saved profile override (removed on delete) |
| `laurinos.orders.v1` | Local orders (empty array after delete) |
| `laurinos.session.v1` | `"signed_in"` / `"signed_out"` (first run defaults to seeded demo guest, Nora) |
| `laurinos.live-orders.v1` | Ids of demo orders that auto-advance status |
| `laurinos.cart.v1` | Cart lines managed by `src/context/CartContext.tsx` |

Seed demo guest: Nora Whitfield, birthday December 18 (so the birthday reward is active in December), with two past orders. To reset the demo, clear the `laurinos.*` keys in `localStorage`.

## Seed data notes

- **Appetizers, Soups & Salads, Handhelds, Sandwiches & More, Fried Plates:** built from the supplied Laurino's menu with the supplied names, prices, descriptions, required choices, and optional add-ons. "Market price" items are stored with `price: null` and are not orderable online.
- **Entrees, Pizzas, Sides:** filled from the live menu at `laurinostavern.com` because the supplied list ended at "Lobster Mac". Two-price pizzas and Eggplant or Chicken Parmesan use required size/protein modifier groups. The duplicate "Fries" entry under Sides was omitted because Fries already appears under Appetizers.
- **Desserts and Drinks:** not present in the supplied (truncated) list or the site scrape. They are draft seed items — Lava Cake, Cheesecake, Cookie Skillet, plus a short drinks list — purely to complete the menu structure. Replace them in `src/data/seed.json` when the real list is available.
- **Offers, profile, and past orders:** sample data for the demo.

## Photos

Stock placeholders are free-license **Pexels** photos saved locally so no third-party requests happen at runtime:

- Menu: `public/menu/<item-id>.jpg` (58 items); Offers: `public/offers/<offer-id>.jpg` (3 images).
- Replace any file with a real photo using the same filename — no code change needed. Missing or broken images automatically fall back to a cream card with the item name in Playfair Display.
- Items currently using the cream fallback card: `hot-tea`.
- Catering/party menu items now reuse the per-item photos from `LaurinosTavern-main/public/parties/food` (imported under the app's `/menu/<item-id>.jpg` filenames).
- Photo ids and license link: `public/menu/credits.json`.

## PWA / Capacitor

- `vite-plugin-pwa` generates `manifest.webmanifest`, `sw.js`, and `registerSW.js`; the app shell, fonts, styles, and scripts are precached, and `/menu/*` + `/offers/*` photos are cached at runtime with `CacheFirst`.
- Icons live in `public/icons/` (`192`, `512`, maskable `512`) plus `apple-touch-icon.png`, `favicon.svg`, and `favicon-32.png`.
- `npm run build` outputs static files to `dist/` for Capacitor (`npx cap add ios` / `android` later). Persisted state and cart are asynchronous, storage-backed, and API calls are all client-side promises.
