// =============================================================================
// guest-test-order — owner/cron fixed test order into Clover (no payment)
// -----------------------------------------------------------------------------
// GET  /functions/v1/guest-test-order  -> config/health only (no order created)
// POST /functions/v1/guest-test-order
// Auth: x-cron-key == CRON_SECRET, or owner Supabase JWT (profiles.role=owner).
//
// Safe by default:
//   - DRY RUN IS THE DEFAULT. A real Clover order is created only when the
//     body explicitly contains "dry_run": false.
//   - The fixed test order is ONE SMALL CHEESE PIZZA with ONE PEPPERONI
//     topping. Custom carts are rejected.
//   - The Clover order title AND note both say "TEST - DO NOT MAKE".
//   - After line items are added, POST /print_event is called and its status
//     is returned. Pass "print": false to skip printing.
//   - Cleanup ("cleanup": true) re-reads the order and deletes it only when
//     the title is exactly "TEST - DO NOT MAKE" and it is unpaid/open with no
//     payments, refunds, or credits. It never touches a paid order.
//   - This function never calls payment/card endpoints, never charges a card,
//     never updates existing orders, and never voids/refunds anything.
//
// Prices are recomputed server-side from the live mapped Clover menu using the
// guest pizza/tax rules; client prices are never accepted. No card data, no
// payment token, no database writes.
// =============================================================================

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { HttpError, requireAdmin } from "../_shared/auth.ts";
import {
  cloverConfig,
  cloverDelete,
  cloverGet,
  cloverPost,
  CloverError,
  fetchCloverMenu,
} from "../_shared/clover.ts";
import { buildMappedMenu } from "../_shared/guestMenu.ts";
import {
  formatPizzaLineSummary,
  OrderValidationError,
  priceCart,
  type CartItemRequest,
  type PricedLine,
} from "../_shared/guestOrder.ts";
import { fail, ok, preflight, readJsonBody } from "../_shared/http.ts";

const TEST_TITLE = "TEST - DO NOT MAKE";
const TEST_ORDER_NOTE = "TEST - DO NOT MAKE";
const TEST_TOPPING = "pepperoni";

/** Fixed test order: one small cheese pizza with one pepperoni topping. */
const TEST_CART: CartItemRequest[] = [
  {
    itemId: "cheese-pizza",
    quantity: 1,
    modifierIds: [],
    pizza: {
      size: "small",
      placements: { [TEST_TOPPING]: "whole" },
      extraCheese: false,
      glutenFree: false,
    },
  },
];

function errorMessage(error: unknown): string {
  return (error as Error)?.message ?? String(error);
}

function lineNote(line: PricedLine): string {
  const parts: string[] = [];
  if (line.pizza) parts.push(formatPizzaLineSummary(line.pizza));
  else if (line.modifiers.length > 0) {
    parts.push(line.modifiers.map((modifier) => modifier.name).join(", "));
  }
  if (line.specialInstructions) parts.push(`Note: ${line.specialInstructions}`);
  return parts.join(" | ").slice(0, 500);
}

interface CloverLineUnit {
  itemId: string;
  payload: Record<string, unknown>;
}

interface CleanupResult {
  deleted: boolean;
  skipped: string | null;
  error: string | null;
}

interface PrintResult {
  skipped: boolean;
  requested: boolean;
  ok: boolean | null;
  status: string;
  event_id: string | null;
  device_id: string | null;
  error?: string;
}

function cleanupEligibility(
  order: any,
  orderId: string,
): { ok: boolean; reason: string | null } {
  if (!order || typeof order !== "object" || String(order.id ?? "") !== orderId) {
    return { ok: false, reason: "order_not_found_or_id_mismatch" };
  }
  if (String(order.title ?? "") !== TEST_TITLE) {
    return { ok: false, reason: "title_mismatch" };
  }
  const state = String(order.state ?? "").toLowerCase();
  if (state !== "open") {
    return { ok: false, reason: `order_state_${state || "unknown"}` };
  }
  const paymentState = String(order.paymentState ?? "").toUpperCase();
  if (paymentState && paymentState !== "OPEN") {
    return { ok: false, reason: `payment_state_${paymentState.toLowerCase()}` };
  }

  // Never assume "unpaid" if Clover did not return the payments expansion:
  // require an explicit empty payments list before deleting anything.
  const payments = order?.payments?.elements;
  if (!Array.isArray(payments)) {
    return { ok: false, reason: "payments_unverified" };
  }
  if (payments.length > 0) {
    return { ok: false, reason: "order_has_payments" };
  }
  for (const key of ["refunds", "credits"] as const) {
    const elements = order?.[key]?.elements;
    if (Array.isArray(elements) && elements.length > 0) {
      return { ok: false, reason: `order_has_${key}` };
    }
  }
  return { ok: true, reason: null };
}

/** Deletes only an open, unpaid order whose title is exactly TEST_TITLE. */
async function guardedDeleteTestOrder(orderId: string): Promise<CleanupResult> {
  let order: any;
  try {
    order = await cloverGet<any>(
      `/orders/${encodeURIComponent(orderId)}`,
      { expand: "payments,refunds,credits" },
    );
  } catch (error) {
    return {
      deleted: false,
      skipped: null,
      error: `Could not verify order before cleanup: ${errorMessage(error)}`,
    };
  }

  const eligible = cleanupEligibility(order, orderId);
  if (!eligible.ok) {
    return { deleted: false, skipped: eligible.reason, error: null };
  }

  try {
    await cloverDelete(`/orders/${encodeURIComponent(orderId)}`);
    return { deleted: true, skipped: null, error: null };
  } catch (error) {
    return { deleted: false, skipped: null, error: errorMessage(error) };
  }
}

async function sendPrintEvent(orderId: string): Promise<PrintResult> {
  try {
    const event = await cloverPost<any>("/print_event", {
      orderRef: { id: orderId },
    });
    return {
      skipped: false,
      requested: true,
      ok: true,
      status: String(event?.state ?? "UNKNOWN"),
      event_id: event?.id ? String(event.id) : null,
      device_id: event?.deviceRef?.id ? String(event.deviceRef.id) : null,
    };
  } catch (error) {
    return {
      skipped: false,
      requested: true,
      ok: false,
      status: "ERROR",
      event_id: null,
      device_id: null,
      error: errorMessage(error),
    };
  }
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "GET" && req.method !== "POST") {
    return fail("method_not_allowed", 405);
  }

  try {
    await requireAdmin(req);
  } catch (error) {
    if (error instanceof HttpError) return fail(error.code, error.status);
    return fail("unauthorized", 401);
  }

  if (req.method === "GET") {
    return ok({
      clover_configured: cloverConfig().configured,
      test_order: {
        item_id: "cheese-pizza",
        size: "small",
        topping: TEST_TOPPING,
        quantity: 1,
      },
      title: TEST_TITLE,
      dry_run_default: true,
      print_default: true,
      cleanup_supported: true,
      hint:
        "POST {} for a dry run; POST {\"dry_run\": false} to create the Clover test order.",
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    return fail("invalid_json", 400);
  }

  if (!cloverConfig().configured) {
    return fail("clover_not_configured", 503);
  }

  if (
    body.cart !== undefined ||
    body.items !== undefined ||
    body.itemId !== undefined
  ) {
    return fail(
      "This endpoint only creates the fixed test order: one small cheese pizza with pepperoni.",
      400,
      { code: "invalid_input" },
    );
  }

  // Dry run is the default; only an explicit boolean false creates an order.
  const dryRun = body.dry_run !== false;
  const shouldPrint = body.print !== false;
  const cleanup = body.cleanup === true;

  try {
    const raw = await fetchCloverMenu();
    const mapped = buildMappedMenu(raw);
    const priced = priceCart(mapped.menu, TEST_CART, 0);

    const units: CloverLineUnit[] = [];
    for (const line of priced.lines) {
      const link = mapped.links.items.get(line.itemId);
      if (!link) {
        throw new OrderValidationError(
          "item_unavailable",
          `${line.name} is not linked to a Clover inventory item.`,
        );
      }
      const note = lineNote(line);
      for (let unit = 0; unit < line.quantity; unit += 1) {
        const payload: Record<string, unknown> = {
          item: { id: link.cloverItemId },
          name: line.name,
          price: line.unitPrice,
          unitQty: 1,
        };
        if (note) payload.note = note;
        units.push({ itemId: line.itemId, payload });
      }
    }

    const preview = {
      items: priced.lines,
      subtotal: priced.subtotal,
      tax: priced.tax,
      tip: priced.tip,
      total: priced.total,
      tax_rate: priced.taxRate,
      clover_line_item_count: units.length,
      title: TEST_TITLE,
      note: TEST_ORDER_NOTE,
    };

    if (dryRun) {
      return ok(
        {
          dry_run: true,
          print_requested: shouldPrint,
          cleanup_requested: cleanup,
          ...preview,
        },
        200,
        { "Cache-Control": "no-store" },
      );
    }

    const order = await cloverPost<any>("/orders", {
      state: "Open",
      currency: "USD",
      taxRemoved: false,
      manualTransaction: false,
      title: TEST_TITLE,
      note: TEST_ORDER_NOTE,
    });
    const orderId = order?.id ? String(order.id) : "";
    if (!orderId) {
      throw new Error("Clover did not return an order id.");
    }

    const createdLineItems: any[] = [];
    try {
      for (const unit of units) {
        const created = await cloverPost<any>(
          `/orders/${encodeURIComponent(orderId)}/line_items`,
          unit.payload,
        );
        createdLineItems.push(created);
      }
    } catch (error) {
      // Do not leave a half-built test order on the POS. Same guarded cleanup:
      // only delete our unpaid, exact-title test order.
      const cleanupResult = await guardedDeleteTestOrder(orderId);
      if (!cleanupResult.deleted) {
        console.error(
          `guest-test-order: guarded cleanup after line-item failure did not delete ${orderId}:`,
          cleanupResult.skipped ?? cleanupResult.error ?? "unknown",
        );
      }
      throw error;
    }

    const printResult: PrintResult = shouldPrint
      ? await sendPrintEvent(orderId)
      : {
        skipped: true,
        requested: false,
        ok: null,
        status: "SKIPPED",
        event_id: null,
        device_id: null,
      };

    let cleanupResult: CleanupResult = {
      deleted: false,
      skipped: null,
      error: null,
    };
    if (cleanup) {
      cleanupResult = await guardedDeleteTestOrder(orderId);
      if (cleanupResult.error) {
        console.error(
          `guest-test-order: cleanup failed for ${orderId}:`,
          cleanupResult.error,
        );
      }
    }

    return ok(
      {
        dry_run: false,
        order_id: orderId,
        state: order.state ?? "Open",
        deleted: cleanupResult.deleted,
        delete_error: cleanupResult.error,
        cleanup_skipped: cleanupResult.skipped,
        ...preview,
        print: printResult,
        print_status: printResult.status,
        clover_order: order,
        clover_line_items: createdLineItems.map((item) => ({
          id: item?.id ?? null,
          name: item?.name ?? null,
          price: item?.price ?? null,
          unitQty: item?.unitQty ?? null,
        })),
      },
      200,
      { "Cache-Control": "no-store" },
    );
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return fail(error.message, 400, { code: error.code });
    }
    if (error instanceof CloverError) {
      console.error(`guest-test-order: ${error.message}`);
      return fail(error.message, error.status === 503 ? 503 : 502, {
        code: "clover_error",
      });
    }
    console.error("guest-test-order failed:", errorMessage(error));
    return fail(errorMessage(error), 500);
  }
});
