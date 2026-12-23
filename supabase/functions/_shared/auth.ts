// Owner/cron gate for internal guest functions (guest-menu-match,
// guest-test-order). Mirrors the staff app's convention: JWT verification is
// handled in code, accepting either x-cron-key == CRON_SECRET (same as
// nightly-reports) or an owner's Supabase access token.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { timingSafeEqual } from "./http.ts";

export interface AdminAuth {
  via: "cron" | "owner";
  userId?: string;
}

export async function requireAdmin(req: Request): Promise<AdminAuth> {
  const cronSecret = Deno.env.get("CRON_SECRET") ?? "";
  const cronKey = req.headers.get("x-cron-key") ?? "";
  if (cronSecret && cronKey && timingSafeEqual(cronKey, cronSecret)) {
    return { via: "cron" };
  }

  const jwt = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!jwt) throw new HttpError(401, "unauthorized");

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceKey) {
    throw new HttpError(500, "supabase_not_configured");
  }

  const db = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });
  const { data: { user }, error } = await db.auth.getUser(jwt);
  if (error || !user) throw new HttpError(401, "unauthorized");

  const { data: profile } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || profile.role !== "owner") {
    throw new HttpError(403, "not_authorized");
  }
  return { via: "owner", userId: user.id };
}

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message?: string) {
    super(message ?? code);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
}
