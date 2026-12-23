// =============================================================================
// guest-menu — public menu read for the guest ordering app
// -----------------------------------------------------------------------------
// GET (or POST) /functions/v1/guest-menu
//
// Fetches the live Clover catalog (same CLOVER_API_TOKEN / CLOVER_MERCHANT_ID
// secrets + REST v3 client approach as the staff app's nightly-reports
// function), maps it to the guest app's MenuResponse contract:
//   { categories, items, modifierGroups }
// with stable guest ids, photo paths, pizza metadata, and prices/availability
// from Clover. No auth: this is the public menu.
//
// Privacy: the response is built field-by-field from categories, items, and
// modifier_groups only. No cost, sales/order, payment, or staff/employee data
// is fetched or returned.
//
// Load protection: successful results are cached in the function isolate for
// 5 minutes (plus HTTP cache headers), and concurrent misses share one Clover
// request, so public traffic cannot hammer the Clover API.
// =============================================================================

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { cloverConfig, CloverError, fetchCloverMenu } from "../_shared/clover.ts";
import { buildMappedMenu, type MenuResponse } from "../_shared/guestMenu.ts";
import { json, preflight } from "../_shared/http.ts";

const MENU_CACHE_TTL_MS = 5 * 60 * 1000;

let menuCache: { fetchedAt: number; menu: MenuResponse } | null = null;
let menuInFlight: Promise<MenuResponse> | null = null;

async function loadMenu(): Promise<{ menu: MenuResponse; cacheHit: boolean }> {
  const now = Date.now();
  if (menuCache && now - menuCache.fetchedAt < MENU_CACHE_TTL_MS) {
    return { menu: menuCache.menu, cacheHit: true };
  }

  if (menuInFlight) {
    return { menu: await menuInFlight, cacheHit: true };
  }

  menuInFlight = (async () => {
    const raw = await fetchCloverMenu();
    const mapped = buildMappedMenu(raw);
    if (mapped.menu.items.length === 0) {
      throw new Error("CLOVER_EMPTY_MENU");
    }
    menuCache = { fetchedAt: Date.now(), menu: mapped.menu };
    return mapped.menu;
  })();

  try {
    const menu = await menuInFlight;
    return { menu, cacheHit: false };
  } finally {
    menuInFlight = null;
  }
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "GET" && req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  if (!cloverConfig().configured) {
    console.error("guest-menu: Clover is not configured");
    return json({ error: "Menu is not configured yet." }, 503);
  }

  try {
    const { menu, cacheHit } = await loadMenu();
    return json(menu, 200, {
      "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=60",
      "X-Menu-Cache": cacheHit ? "hit" : "miss",
    });
  } catch (error) {
    if (error instanceof CloverError) {
      console.error(`guest-menu: ${error.message}`);
      if (error.status === 503) {
        return json({ error: "Menu is not configured yet." }, 503);
      }
    } else if ((error as Error)?.message === "CLOVER_EMPTY_MENU") {
      console.error("guest-menu: Clover returned no sellable items");
    } else {
      console.error("guest-menu failed:", (error as Error)?.message ?? String(error));
    }
    return json({ error: "Menu is temporarily unavailable." }, 502);
  }
});
