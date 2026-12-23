// =============================================================================
// guest-menu-match — owner/cron diagnostic: Clover menu ↔ guest seed ids
// -----------------------------------------------------------------------------
// GET / POST /functions/v1/guest-menu-match
// Auth: x-cron-key == CRON_SECRET, or owner Supabase JWT (profiles.role=owner).
//
// Full audit report for confirming bindings before writing
// src/data/cloverMap.ts. Pulls every Clover item/category/modifier group/
// modifier with IDs, names, prices, hidden/available status and min/max
// required picks; sorts guest items and required options into SURE / NOT_SURE
// / NOT_FOUND; shows side-by-side choices; lists Clover-only and suspicious
// (duplicate/old/DoorDash/Uber) items. Read-only; never writes the map.
// =============================================================================

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { HttpError, requireAdmin } from "../_shared/auth.ts";
import { CloverError, fetchCloverMenu } from "../_shared/clover.ts";
import { buildMatchReport } from "../_shared/guestMenuAudit.ts";
import { fail, ok, preflight } from "../_shared/http.ts";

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

  try {
    const raw = await fetchCloverMenu();
    const report = buildMatchReport(raw);
    return ok(report, 200, { "Cache-Control": "no-store" });
  } catch (error) {
    if (error instanceof CloverError) {
      console.error(`guest-menu-match: ${error.message}`);
      return fail(error.message, error.status === 503 ? 503 : 502, {
        code: "clover_error",
      });
    }
    console.error("guest-menu-match failed:", (error as Error)?.message ?? String(error));
    return fail("Menu match failed.", 500);
  }
});
