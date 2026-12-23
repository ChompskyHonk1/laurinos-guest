// Clover REST v3 client for the guest functions.
//
// Same connection approach as the staff app's nightly-reports function:
// - secret names: CLOVER_API_TOKEN + CLOVER_MERCHANT_ID (read via Deno.env)
// - base URL: https://api.clover.com/v3/merchants/{merchantId}
// - Authorization: Bearer <CLOVER_API_TOKEN>
// - retries 429/5xx with short exponential backoff + pagination helper.
// Secrets never leave the edge function.

export interface CloverConfig {
  token: string;
  merchantId: string;
  configured: boolean;
}

export function cloverConfig(): CloverConfig {
  const token = Deno.env.get("CLOVER_API_TOKEN") ?? "";
  const merchantId = Deno.env.get("CLOVER_MERCHANT_ID") ?? "";
  return { token, merchantId, configured: Boolean(token && merchantId) };
}

export class CloverError extends Error {
  readonly status: number;
  readonly path: string;
  readonly detail: string;

  constructor(status: number, path: string, detail: string) {
    super(`Clover ${status} ${path}: ${detail}`.slice(0, 500));
    this.name = "CloverError";
    this.status = status;
    this.path = path;
    this.detail = detail;
  }
}

export interface CloverCategory {
  id: string;
  name?: string;
  sortOrder?: number | string;
  deleted?: boolean;
  hidden?: boolean;
  parentCategory?: { id?: string };
}

export interface CloverModifier {
  id: string;
  name?: string;
  alternateName?: string;
  price?: number;
  available?: boolean;
  hidden?: boolean;
  deleted?: boolean;
  sortOrder?: number;
}

export interface CloverModifierGroup {
  id: string;
  name?: string;
  alternateName?: string;
  minRequired?: number;
  maxAllowed?: number;
  available?: boolean;
  hidden?: boolean;
  deleted?: boolean;
  sortOrder?: number;
  modifiers?: { elements?: CloverModifier[] };
  items?: { elements?: Array<{ id: string }> };
}

export interface CloverItem {
  id: string;
  name?: string;
  alternateName?: string;
  description?: string;
  price?: number | null;
  priceType?: string;
  available?: boolean;
  hidden?: boolean;
  deleted?: boolean;
  isRevenue?: boolean;
  code?: string;
  sku?: string;
  sortOrder?: number;
  categories?: { elements?: CloverCategory[] };
  modifierGroups?: {
    elements?: Array<{
      id: string;
      name?: string;
      minRequired?: number;
      maxAllowed?: number;
      deleted?: boolean;
      hidden?: boolean;
      modifiers?: { elements?: CloverModifier[] };
    }>;
  };
}

export interface CloverMenuRaw {
  categories: CloverCategory[];
  items: CloverItem[];
  modifierGroups: CloverModifierGroup[];
}

const REQUEST_TIMEOUT_MS = 15_000;

function baseUrl(merchantId: string): string {
  return `https://api.clover.com/v3/merchants/${encodeURIComponent(merchantId)}`;
}

async function cloverRequest<T>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  params: Record<string, string | number> = {},
  body?: unknown,
  retry = method === "GET",
): Promise<T> {
  const { token, merchantId, configured } = cloverConfig();
  if (!configured) {
    throw new CloverError(
      503,
      path,
      "Clover is not configured (CLOVER_API_TOKEN / CLOVER_MERCHANT_ID)",
    );
  }

  const url = new URL(`${baseUrl(merchantId)}${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  const attempts = retry ? 4 : 1;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const res = await fetch(url.toString(), {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          "User-Agent": "LaurinosGuest/1.0",
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (res.ok) {
        const text = await res.text();
        if (!text) return {} as T;
        return JSON.parse(text) as T;
      }

      const text = await res.text().catch(() => "");
      const detail = text.slice(0, 400);
      lastError = new CloverError(res.status, path, detail);
      if (retry && (res.status === 429 || res.status >= 500)) {
        await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
        continue;
      }
      throw lastError;
    } catch (error) {
      if (error instanceof CloverError) throw error;
      lastError = error;
      if (retry && attempt < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
        continue;
      }
      throw error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Clover request failed");
}

export function cloverGet<T = any>(
  path: string,
  params: Record<string, string | number> = {},
): Promise<T> {
  return cloverRequest<T>("GET", path, params);
}

export function cloverPost<T = any>(
  path: string,
  body: unknown,
  params: Record<string, string | number> = {},
): Promise<T> {
  return cloverRequest<T>("POST", path, params, body, false);
}

export function cloverDelete<T = any>(path: string): Promise<T> {
  return cloverRequest<T>("DELETE", path, {}, undefined, false);
}

export async function paginate(
  path: string,
  params: Record<string, string | number> = {},
  max = 10_000,
): Promise<any[]> {
  const out: any[] = [];
  const limit = 100;
  let offset = 0;
  while (offset < max) {
    const page = await cloverGet<any>(path, { ...params, limit, offset });
    const elements = Array.isArray(page?.elements) ? page.elements : [];
    out.push(...elements);
    if (elements.length < limit) break;
    offset += limit;
  }
  return out;
}

/** Pulls categories, items (with categories + modifier groups), and modifier groups. */
export async function fetchCloverMenu(): Promise<CloverMenuRaw> {
  const [categories, items, modifierGroups] = await Promise.all([
    paginate("/categories"),
    paginate("/items", { expand: "categories,modifierGroups" }),
    paginate("/modifier_groups", { expand: "modifiers" }),
  ]);
  return {
    categories: categories as CloverCategory[],
    items: items as CloverItem[],
    modifierGroups: modifierGroups as CloverModifierGroup[],
  };
}
