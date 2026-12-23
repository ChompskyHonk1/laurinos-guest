// Audit/report builder for guest-menu-match.
//
// This module is diagnostic only: it compares the guest seed menu against the
// full Clover catalog and classifies every guest item and option as
// SURE / NOT_SURE / NOT_FOUND. It NEVER feeds guest-menu — runtime bindings
// come only from src/data/cloverMap.ts.

import {
  GUEST_CATALOG,
  PIZZA_EXTRA_CHEESE_CENTS,
  PIZZA_GLUTEN_FREE_CENTS,
  PIZZA_TOPPING_PRICE_CENTS,
  PIZZA_TOPPINGS,
  type GuestModifierGroup,
} from "./guestCatalog.ts";
import type {
  CloverItem,
  CloverMenuRaw,
  CloverModifier,
  CloverModifierGroup,
} from "./clover.ts";

const CLOSE_THRESHOLD = 0.55;
const NEAR_MISS_THRESHOLD = 0.25;
const CHOICE_LIMIT = 25;

/* ------------------------------ Name scoring ------------------------------ */

export function normalizeName(input: unknown): string {
  return String(input ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’'`]/g, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the\s+/, "")
    .replace(/\s+/g, " ");
}

function bigrams(value: string): Map<string, number> {
  const out = new Map<string, number>();
  if (value.length < 2) {
    out.set(value, 1);
    return out;
  }
  for (let i = 0; i < value.length - 1; i += 1) {
    const gram = value.slice(i, i + 2);
    out.set(gram, (out.get(gram) ?? 0) + 1);
  }
  return out;
}

function diceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const left = bigrams(a);
  const right = bigrams(b);
  let intersection = 0;
  let leftTotal = 0;
  let rightTotal = 0;
  for (const count of left.values()) leftTotal += count;
  for (const count of right.values()) rightTotal += count;
  for (const [gram, count] of left) {
    const other = right.get(gram);
    if (other) intersection += Math.min(count, other);
  }
  return leftTotal + rightTotal === 0 ? 0 : (2 * intersection) / (leftTotal + rightTotal);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function intOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function finitePrice(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function modifierPriceCents(value: unknown): number {
  return finitePrice(value) ?? 0;
}

function cloverItemPriceCents(item: CloverItem): number | null {
  if (String(item.priceType ?? "").toUpperCase() === "VARIABLE") return null;
  return finitePrice(item.price);
}

/* ------------------------------- Aliases ---------------------------------- */

const ITEM_ALIASES: Record<string, string> = {
  quahog: "quahog",
  quahogs: "quahog",
  "stuffed quahog": "quahog",
  "stuffed quahogs": "quahog",
  "baked stuffed quahog": "quahog",
  "french fries": "fries",
  wings: "chicken-wings",
  "chicken wing": "chicken-wings",
  "clam chowder": "homemade-clam-chowder",
  "new england clam chowder": "homemade-clam-chowder",
  "grilled bourbon steak tips": "grilled-bourbon-steak-tips",
  "bourbon steak tips": "grilled-bourbon-steak-tips",
  "chicken parm": "chicken-parmesan",
  "eggplant parm": "eggplant-parmesan",
  "mimis burger": "mimi-burger",
  "philly cheesesteak": "philly-cheese-sub",
  "philly cheese steak": "philly-cheese-sub",
  "seared scallops": "pan-seared-scallops",
  "veg of the day": "vegetable-of-the-day",
  soda: "fountain-soda",
  lemonade: "fresh-lemonade",
  water: "bottled-water",
  tea: "hot-tea",
  "cheese pizza": "cheese-pizza",
  "pesto lovers pizza": "pesto-lovers-pizza",
  "meat lovers pizza": "meat-lovers-pizza",
  "big mac pizza": "big-mac-pizza",
  "the greek pizza": "greek-pizza",
  "vegetarian pizza": "vegetarian-pizza",
  "buffalo chicken pizza": "buffalo-chicken-pizza",
  "kitchen sink pizza": "kitchen-sink-pizza",
  "tubbys pie pizza": "tubbys-pie",
  "tubby s pie": "tubbys-pie",
};

const GROUP_ALIASES: Record<string, string> = {
  sauce: "wings-sauce",
  "wing sauce": "wings-sauce",
  "choose your sauce": "wings-sauce",
  "garlic bread": "garlic-bread-style",
  "garlic bread style": "garlic-bread-style",
  "add a little surf": "sandbar-lobster",
  "add lobster": "sandbar-lobster",
  protein: "salad-protein",
  "add protein": "salad-protein",
  "add a protein": "salad-protein",
  "choose a side": "sandwich-side",
  "sandwich side": "sandwich-side",
  "choose your protein": "philly-protein",
  "philly protein": "philly-protein",
  "choose your parmesan": "entree-parm-protein",
  "parmesan choice": "entree-parm-protein",
  "choose your flavor": "fountain-soda-flavor",
  "soda flavor": "fountain-soda-flavor",
  flavor: "fountain-soda-flavor",
};

const MODIFIER_ALIASES: Record<string, string[]> = {
  coleslaw: ["side-coleslaw"],
  "cole slaw": ["side-coleslaw"],
  "sliced steak": ["philly-steak"],
  steak: ["philly-steak"],
  "grilled chicken": ["philly-chicken"],
  "chicken philly": ["philly-chicken"],
  "fries": ["fries-app-small", "fries-app-large"],
  "eggplant parm": ["parm-eggplant"],
  "chicken parm": ["parm-chicken"],
};

function aliasesForTarget(
  aliasMap: Record<string, string>,
  targetId: string,
): string[] {
  const out: string[] = [];
  for (const [alias, id] of Object.entries(aliasMap)) {
    if (id === targetId) out.push(normalizeName(alias));
  }
  return out;
}

function aliasesForModifier(targetId: string): string[] {
  const out: string[] = [];
  for (const [alias, ids] of Object.entries(MODIFIER_ALIASES)) {
    if (ids.includes(targetId)) out.push(normalizeName(alias));
  }
  return out;
}

/* ----------------------------- Catalog build ------------------------------ */

export interface CloverCatalog {
  counts: {
    categories: number;
    items: number;
    modifier_groups: number;
    modifiers: number;
  };
  categories: Array<Record<string, unknown>>;
  items: Array<Record<string, unknown>>;
  modifier_groups: Array<Record<string, unknown>>;
  modifiers: Array<Record<string, unknown>>;
}

interface MergedGroup {
  id: string;
  name: string;
  alternateName: string | null;
  minRequired: number | null;
  maxAllowed: number | null;
  hidden: boolean;
  available: boolean;
  deleted: boolean;
  sortOrder: number | null;
  modifiers: Map<string, CloverModifier>;
}

interface CatalogBuild {
  catalog: CloverCatalog;
  groups: MergedGroup[];
  items: Array<Record<string, any>>;
  categories: Array<Record<string, any>>;
  itemNamesById: Map<string, string>;
}

function buildCatalog(raw: CloverMenuRaw): CatalogBuild {
  const categoryItemIds = new Map<string, Set<string>>();
  for (const item of raw.items) {
    for (const category of item.categories?.elements ?? []) {
      if (!category?.id) continue;
      if (!categoryItemIds.has(category.id)) categoryItemIds.set(category.id, new Set());
      categoryItemIds.get(category.id)!.add(item.id);
    }
  }
  const categories = raw.categories.map((category) => ({
    id: category.id,
    name: String(category.name ?? ""),
    sort_order: intOrNull(category.sortOrder),
    hidden: Boolean(category.hidden),
    deleted: Boolean(category.deleted),
    parent_id: category.parentCategory?.id ?? null,
    item_ids: [...(categoryItemIds.get(category.id) ?? [])],
  }));
  const categoryById = new Map(categories.map((category) => [category.id, category]));

  const groupItemIds = new Map<string, Set<string>>();
  const itemGroupIds = new Map<string, Set<string>>();
  const addAssociation = (itemId: string, groupId: string) => {
    if (!itemId || !groupId) return;
    if (!groupItemIds.has(groupId)) groupItemIds.set(groupId, new Set());
    groupItemIds.get(groupId)!.add(itemId);
    if (!itemGroupIds.has(itemId)) itemGroupIds.set(itemId, new Set());
    itemGroupIds.get(itemId)!.add(groupId);
  };

  const groupsById = new Map<string, MergedGroup>();
  const upsertGroup = (source: Partial<CloverModifierGroup>, preferSource: boolean) => {
    if (!source?.id) return;
    let group = groupsById.get(source.id);
    if (!group) {
      group = {
        id: source.id,
        name: "",
        alternateName: null,
        minRequired: null,
        maxAllowed: null,
        hidden: false,
        available: true,
        deleted: false,
        sortOrder: null,
        modifiers: new Map(),
      };
      groupsById.set(source.id, group);
    }
    if (preferSource || !group.name) {
      if (source.name !== undefined) group.name = String(source.name ?? "");
    }
    if (preferSource || group.alternateName == null) {
      if (source.alternateName !== undefined) {
        group.alternateName = source.alternateName ? String(source.alternateName) : null;
      }
    }
    if (preferSource || group.minRequired == null) {
      const value = intOrNull(source.minRequired);
      if (value != null) group.minRequired = value;
    }
    if (preferSource || group.maxAllowed == null) {
      const value = intOrNull(source.maxAllowed);
      if (value != null) group.maxAllowed = value;
    }
    if (preferSource) {
      group.hidden = Boolean(source.hidden);
      group.available = source.available !== false;
      group.deleted = Boolean(source.deleted);
      if (source.sortOrder != null) group.sortOrder = intOrNull(source.sortOrder);
    }
    for (const modifier of source.modifiers?.elements ?? []) {
      if (modifier?.id && !group.modifiers.has(modifier.id)) {
        group.modifiers.set(modifier.id, modifier);
      }
    }
  };

  for (const group of raw.modifierGroups) upsertGroup(group, true);
  for (const item of raw.items) {
    for (const embedded of item.modifierGroups?.elements ?? []) {
      upsertGroup(embedded as Partial<CloverModifierGroup>, false);
    }
  }

  for (const item of raw.items) {
    for (const embedded of item.modifierGroups?.elements ?? []) {
      if (embedded?.id) addAssociation(item.id, embedded.id);
    }
  }
  for (const group of raw.modifierGroups) {
    for (const ref of group.items?.elements ?? []) {
      if (ref?.id) addAssociation(ref.id, group.id);
    }
  }

  const groups: MergedGroup[] = [...groupsById.values()];
  const groupCatalog = groups.map((group) => {
    const modifiers = [...group.modifiers.values()].map((modifier) => ({
      id: modifier.id,
      name: String(modifier.name ?? ""),
      alternate_name: modifier.alternateName ? String(modifier.alternateName) : null,
      price_cents: modifierPriceCents(modifier.price),
      hidden: Boolean(modifier.hidden),
      available: modifier.available !== false,
      deleted: Boolean(modifier.deleted),
      sort_order: intOrNull(modifier.sortOrder),
    }));
    return {
      id: group.id,
      name: group.name,
      alternate_name: group.alternateName,
      min_required: group.minRequired,
      max_allowed: group.maxAllowed,
      hidden: group.hidden,
      available: group.available,
      deleted: group.deleted,
      sort_order: group.sortOrder,
      item_ids: [...(groupItemIds.get(group.id) ?? [])],
      modifiers,
    };
  });

  const modifierCatalog: Array<Record<string, any>> = [];
  for (const group of groupCatalog) {
    for (const modifier of group.modifiers as Array<Record<string, any>>) {
      modifierCatalog.push({
        ...modifier,
        group_id: group.id,
        group_name: group.name,
        group_hidden: group.hidden,
        group_available: group.available,
        group_deleted: group.deleted,
        group_min_required: group.min_required,
        group_max_allowed: group.max_allowed,
      });
    }
  }

  const items = raw.items.map((item) => {
    const itemCategories = (item.categories?.elements ?? []).map((cat) => ({
      id: cat.id,
      name: String(cat.name ?? categoryById.get(cat.id)?.name ?? ""),
    }));
    const categoryIds = [...new Set(itemCategories.map((cat) => cat.id))];
    const groupIds = [...(itemGroupIds.get(item.id) ?? [])];
    return {
      id: item.id,
      name: String(item.name ?? ""),
      alternate_name: item.alternateName ? String(item.alternateName) : null,
      description: item.description ?? null,
      price_cents: cloverItemPriceCents(item),
      price_type: item.priceType ?? null,
      hidden: Boolean(item.hidden),
      available: item.available !== false,
      deleted: Boolean(item.deleted),
      is_revenue: item.isRevenue !== false,
      code: item.code ?? null,
      sku: item.sku ?? null,
      sort_order: intOrNull(item.sortOrder),
      category_ids: categoryIds,
      category_names: itemCategories.map((cat) => cat.name).filter(Boolean),
      categories: itemCategories,
      modifier_group_ids: groupIds,
    };
  });

  const catalog: CloverCatalog = {
    counts: {
      categories: categories.length,
      items: items.length,
      modifier_groups: groupCatalog.length,
      modifiers: modifierCatalog.length,
    },
    categories,
    items,
    modifier_groups: groupCatalog,
    modifiers: modifierCatalog,
  };

  return {
    catalog,
    groups,
    items,
    categories,
    itemNamesById: new Map(items.map((item) => [String(item.id), String(item.name)])),
  };
}

/* ------------------------------ Classification ---------------------------- */

interface CandidateCore {
  key: string;
  names: Array<string | null | undefined>;
  priceCents: number | null;
  payload: Record<string, any>;
}

interface TargetSpec {
  names: Array<string | null | undefined>;
  aliases?: Iterable<string>;
  priceMatches?: (candidate: CandidateCore) => boolean;
  extrasMatch?: (candidate: CandidateCore) => boolean;
  successReasons?: string[];
}

interface Classification {
  status: "SURE" | "NOT_SURE" | "NOT_FOUND";
  reasons: string[];
  auto_pick_allowed: boolean;
  suggested_binding: string | null;
  close_candidate_count: number;
  choices_truncated: boolean;
  choices: Array<Record<string, any>>;
  near_misses: Array<Record<string, any>>;
}

function classifyCore(target: TargetSpec, candidates: CandidateCore[]): Classification {
  const targetNorms = [...new Set(target.names.map(normalizeName).filter(Boolean))];
  const aliasSet = new Set(
    [...(target.aliases ?? [])].map(normalizeName).filter(Boolean),
  );

  const scored = candidates.map((candidate) => {
    const candidateNorms = [
      ...new Set(candidate.names.map(normalizeName).filter(Boolean)),
    ];
    let score = 0;
    let sameName = false;
    let aliasMatch = false;
    for (const targetNorm of targetNorms) {
      for (const candidateNorm of candidateNorms) {
        if (targetNorm === candidateNorm) {
          score = 1;
          sameName = true;
        } else {
          score = Math.max(score, diceSimilarity(targetNorm, candidateNorm));
        }
        if (aliasSet.has(candidateNorm)) {
          aliasMatch = true;
          score = Math.max(score, 0.78);
        }
      }
    }
    const priceMatch = target.priceMatches ? target.priceMatches(candidate) : true;
    const extrasMatch = target.extrasMatch ? target.extrasMatch(candidate) : true;
    const close = sameName || aliasMatch || score >= CLOSE_THRESHOLD;
    return { candidate, score: round2(score), sameName, aliasMatch, priceMatch, extrasMatch, close };
  });

  const closeScored = scored
    .filter((entry) => entry.close)
    .sort((a, b) => {
      if (a.sameName !== b.sameName) return a.sameName ? -1 : 1;
      if (a.priceMatch !== b.priceMatch) return a.priceMatch ? -1 : 1;
      if (a.score !== b.score) return b.score - a.score;
      return a.candidate.key.localeCompare(b.candidate.key);
    });

  const choices = closeScored.slice(0, CHOICE_LIMIT).map((entry) => ({
    ...entry.candidate.payload,
    score: entry.score,
    same_name: entry.sameName,
    alias_match: entry.aliasMatch,
    price_match: entry.priceMatch,
    extras_match: entry.extrasMatch,
  }));

  const nearMisses = scored
    .filter((entry) => !entry.close && entry.score >= NEAR_MISS_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((entry) => ({
      ...entry.candidate.payload,
      score: entry.score,
      same_name: entry.sameName,
      alias_match: entry.aliasMatch,
      price_match: entry.priceMatch,
      extras_match: entry.extrasMatch,
    }));

  const reasons: string[] = [];
  let status: Classification["status"];

  if (closeScored.length === 0) {
    status = "NOT_FOUND";
    reasons.push("no_close_match");
  } else {
    const exact = closeScored.filter((entry) => entry.sameName);
    if (exact.length === 1 && closeScored.length === 1) {
      if (!exact[0].priceMatch) reasons.push("price_mismatch");
      if (!exact[0].extrasMatch) reasons.push("required_picks_or_limits_mismatch");
      if (reasons.length === 0) {
        status = "SURE";
        reasons.push(...(target.successReasons ?? ["same_name", "same_price"]));
      } else {
        status = "NOT_SURE";
      }
    } else {
      status = "NOT_SURE";
      if (exact.length === 0) reasons.push("close_name_only");
      else if (exact.length > 1) reasons.push("multiple_exact_names");
      if (closeScored.length > 1) reasons.push("multiple_candidates");
      if (exact.length > 0 && exact.some((entry) => !entry.priceMatch)) {
        reasons.push("price_mismatch");
      }
      if (exact.length > 0 && exact.some((entry) => !entry.extrasMatch)) {
        reasons.push("required_picks_or_limits_mismatch");
      }
      if (reasons.length === 0) reasons.push("needs_confirmation");
    }
  }

  return {
    status,
    reasons: [...new Set(reasons)],
    auto_pick_allowed: status === "SURE",
    suggested_binding: status === "SURE" ? closeScored[0].candidate.key : null,
    close_candidate_count: closeScored.length,
    choices_truncated: closeScored.length > choices.length,
    choices,
    near_misses: nearMisses,
  };
}

/* ------------------------------ Suspicious -------------------------------- */

const SUSPICIOUS_RULES: Array<[RegExp, string]> = [
  [/door\s*dash/i, "doordash"],
  [/uber\s*eats?|ubereats/i, "uber"],
  [/grubhub|postmates/i, "grubhub_postmates"],
  [/delivery|take\s*out|takeout|online\s*order/i, "delivery_or_online"],
  [/\bold\b|archive|legacy|inactive|retired/i, "old_or_inactive"],
  [/\bdo\s*not\s*use\b|\bdon'?t\s*use\b|\btest\b|\btemp(orary)?\b/i, "do_not_use_or_test"],
  [/\bcopy\b|\bduplicate\b/i, "copy_or_duplicate"],
];

function baseItemName(name: string): string {
  const removable = new Set([
    "doordash",
    "door",
    "dash",
    "uber",
    "eats",
    "ubereats",
    "grubhub",
    "postmates",
    "delivery",
    "takeout",
    "take",
    "out",
    "online",
    "order",
    "orders",
    "old",
    "new",
    "legacy",
    "inactive",
    "archive",
    "test",
    "temp",
    "temporary",
    "copy",
    "duplicate",
  ]);
  return normalizeName(name)
    .split(" ")
    .filter((token) => token && !removable.has(token) && !/^\d{2,4}$/.test(token))
    .join(" ");
}

function buildSuspicious(
  catalog: CloverCatalog,
): {
  suspicious_items: Array<Record<string, any>>;
  duplicates: Array<Record<string, any>>;
  old_or_inactive_items: Array<Record<string, any>>;
  delivery_channel_items: Array<Record<string, any>>;
} {
  const items = catalog.items as Array<Record<string, any>>;
  const byBase = new Map<string, Array<Record<string, any>>>();
  for (const item of items) {
    const base = baseItemName(String(item.name ?? ""));
    if (!base) continue;
    if (!byBase.has(base)) byBase.set(base, []);
    byBase.get(base)!.push(item);
  }
  const duplicateInfo = new Map<string, Array<Record<string, any>>>();
  const duplicateGroups: Array<Record<string, any>> = [];
  for (const [base, group] of byBase) {
    if (group.length < 2) continue;
    const members = group.map((item) => ({
      clover_id: item.id,
      name: item.name,
      price_cents: item.price_cents,
      hidden: item.hidden,
      available: item.available,
      deleted: item.deleted,
    }));
    duplicateGroups.push({ base_name: base, items: members });
    for (const item of group) {
      duplicateInfo.set(String(item.id), members.filter((m) => m.clover_id !== item.id));
    }
  }

  const suspiciousItems = items.map((item) => {
    const reasons: string[] = [];
    const name = String(item.name ?? "");
    for (const [pattern, reason] of SUSPICIOUS_RULES) {
      if (pattern.test(name)) reasons.push(reason);
    }
    if (item.deleted) reasons.push("deleted");
    if (item.hidden) reasons.push("hidden");
    if (item.available === false) reasons.push("available_false");
    if (duplicateInfo.has(String(item.id))) reasons.push("possible_duplicate");
    if (reasons.length === 0) return null;
    return {
      clover_id: item.id,
      name,
      price_cents: item.price_cents,
      price_type: item.price_type,
      category_ids: item.category_ids,
      category_names: item.category_names,
      hidden: item.hidden,
      available: item.available,
      deleted: item.deleted,
      reasons: [...new Set(reasons)],
      duplicate_of: duplicateInfo.get(String(item.id)) ?? [],
    };
  }).filter(Boolean) as Array<Record<string, any>>;

  const oldOrInactive = suspiciousItems.filter((item) =>
    item.reasons.some((reason: string) =>
      ["old_or_inactive", "deleted", "hidden", "available_false", "do_not_use_or_test"].includes(reason)
    )
  );
  const deliveryChannel = suspiciousItems.filter((item) =>
    item.reasons.some((reason: string) =>
      ["doordash", "uber", "grubhub_postmates", "delivery_or_online"].includes(reason)
    )
  );
  return {
    suspicious_items: suspiciousItems,
    duplicates: duplicateGroups,
    old_or_inactive_items: oldOrInactive,
    delivery_channel_items: deliveryChannel,
  };
}

/* ------------------------------ Main report ------------------------------- */

function detectTokens(...names: Array<string | null | undefined>): Set<string> {
  const tokens = new Set<string>();
  for (const name of names) {
    for (const token of normalizeName(name).split(" ")) {
      if (token) tokens.add(token);
    }
  }
  return tokens;
}

const BURGER_TEMPERATURES = [
  { id: "rare", name: "Rare", aliases: ["rare"] },
  { id: "medium-rare", name: "Medium Rare", aliases: ["medium rare", "med rare", "m r"] },
  { id: "medium", name: "Medium", aliases: ["medium", "med"] },
  { id: "medium-well", name: "Medium Well", aliases: ["medium well", "med well", "m w"] },
  { id: "well-done", name: "Well Done", aliases: ["well done", "well", "well done burger"] },
];

export function buildMatchReport(raw: CloverMenuRaw): Record<string, any> {
  const built = buildCatalog(raw);
  const { catalog, groups, items: cloverItems, categories: cloverCategories } = built;
  const categoryById = new Map(
    GUEST_CATALOG.categories.map((category) => [category.id, category]),
  );

  const activeCloverItems = cloverItems.filter((item) => !item.deleted);
  const itemCandidates: CandidateCore[] = activeCloverItems.map((item) => ({
    key: String(item.id),
    names: [item.name, item.alternate_name],
    priceCents: item.price_cents,
    payload: {
      clover_id: item.id,
      clover_name: item.name,
      clover_price_cents: item.price_cents,
      price_type: item.price_type,
      category_id: item.categories?.[0]?.id ?? null,
      category_name: item.categories?.[0]?.name ?? null,
      categories: item.categories ?? [],
      hidden: item.hidden,
      available: item.available,
      deleted: item.deleted,
      modifier_group_ids: item.modifier_group_ids,
      sort_order: item.sort_order,
    },
  }));

  const itemAudits = GUEST_CATALOG.items.map((guestItem) => {
    const guestCategory = categoryById.get(guestItem.categoryId);
    const classification = classifyCore({
      names: [guestItem.name, guestItem.id.replace(/-/g, " ")],
      aliases: aliasesForTarget(ITEM_ALIASES, guestItem.id),
      priceMatches: (candidate) => candidate.priceCents === guestItem.price,
      successReasons: ["same_name", "same_price"],
    }, itemCandidates.map((candidate) => ({
      ...candidate,
      payload: {
        ...candidate.payload,
        price_diff_cents:
          guestItem.price != null && candidate.priceCents != null
            ? candidate.priceCents - guestItem.price
            : null,
      },
    })));

    return {
      guest: {
        id: guestItem.id,
        name: guestItem.name,
        price_cents: guestItem.price,
        category_id: guestItem.categoryId,
        category_name: guestCategory?.name ?? guestItem.categoryId,
      },
      ...classification,
    };
  });

  const sureItems = itemAudits.filter((entry) => entry.status === "SURE");
  const notSureItems = itemAudits.filter((entry) => entry.status === "NOT_SURE");
  const notFoundItems = itemAudits.filter((entry) => entry.status === "NOT_FOUND");

  /* ------------------------- Clover-only / suspicious ---------------------- */
  const referencedCloverItemIds = new Set<string>();
  for (const entry of itemAudits) {
    for (const choice of entry.choices) {
      if (choice.clover_id) referencedCloverItemIds.add(String(choice.clover_id));
    }
  }
  const cloverOnlyItems = cloverItems
    .filter((item) => !referencedCloverItemIds.has(String(item.id)))
    .map((item) => ({
      clover_id: item.id,
      name: item.name,
      price_cents: item.price_cents,
      price_type: item.price_type,
      category_ids: item.category_ids,
      category_names: item.category_names,
      hidden: item.hidden,
      available: item.available,
      deleted: item.deleted,
      modifier_group_ids: item.modifier_group_ids,
      sort_order: item.sort_order,
    }));

  const suspicious = buildSuspicious(catalog);

  /* ----------------------------- Options audit ----------------------------- */
  const activeGroupCatalog = (catalog.modifier_groups as Array<Record<string, any>>)
    .filter((group) => !group.deleted);

  const groupCandidates: CandidateCore[] = activeGroupCatalog.map((group) => ({
    key: String(group.id),
    names: [group.name, group.alternate_name],
    priceCents: null,
    payload: {
      clover_group_id: group.id,
      clover_group_name: group.name,
      alternate_name: group.alternate_name,
      min_required: group.min_required,
      max_allowed: group.max_allowed,
      hidden: group.hidden,
      available: group.available,
      deleted: group.deleted,
      item_ids: group.item_ids,
      item_names: (group.item_ids as string[]).map((id) => built.itemNamesById.get(id) ?? id),
      modifiers: group.modifiers,
    },
  }));

  const modifierEntries = (catalog.modifiers as Array<Record<string, any>>)
    .filter((modifier) => !modifier.deleted && !modifier.group_deleted);

  const modifierCandidates: CandidateCore[] = modifierEntries.map((modifier) => ({
    key: String(modifier.id),
    names: [modifier.name, modifier.alternate_name],
    priceCents: modifier.price_cents,
    payload: {
      clover_modifier_id: modifier.id,
      clover_modifier_name: modifier.name,
      alternate_name: modifier.alternate_name,
      price_cents: modifier.price_cents,
      group_id: modifier.group_id,
      group_name: modifier.group_name,
      group_min_required: modifier.group_min_required,
      group_max_allowed: modifier.group_max_allowed,
      group_hidden: modifier.group_hidden,
      group_available: modifier.group_available,
      group_deleted: modifier.group_deleted,
      hidden: modifier.hidden,
      available: modifier.available,
      deleted: modifier.deleted,
      sort_order: modifier.sort_order,
    },
  }));

  function auditGuestGroup(guestGroup: GuestModifierGroup): Record<string, any> {
    const groupClassification = classifyCore({
      names: [guestGroup.name],
      aliases: aliasesForTarget(GROUP_ALIASES, guestGroup.id),
      extrasMatch: (candidate) => {
        const payload = candidate.payload;
        return (
          payload.min_required === guestGroup.minRequired &&
          payload.max_allowed === guestGroup.maxAllowed
        );
      },
      successReasons: ["same_name", "same_min_max"],
    }, groupCandidates);

    const choiceGroupIds = new Set(
      groupClassification.choices.map((choice) => String(choice.clover_group_id)),
    );
    const scopedModifierCandidates = modifierCandidates.filter((candidate) =>
      choiceGroupIds.has(String(candidate.payload.group_id))
    );
    const modifierPool = scopedModifierCandidates.length > 0
      ? scopedModifierCandidates
      : modifierCandidates;

    const modifiers = guestGroup.modifiers.map((guestModifier) => {
      const modifierClassification = classifyCore({
        names: [guestModifier.name],
        aliases: aliasesForModifier(guestModifier.id),
        priceMatches: (candidate) => candidate.priceCents === guestModifier.price,
        successReasons: ["same_name", "same_price"],
      }, modifierPool);

      return {
        guest_modifier: {
          id: guestModifier.id,
          name: guestModifier.name,
          price_cents: guestModifier.price,
        },
        ...modifierClassification,
        choices: modifierClassification.choices.map((choice) => ({
          ...choice,
          price_diff_cents:
            typeof choice.price_cents === "number"
              ? choice.price_cents - guestModifier.price
              : null,
        })),
      };
    });

    return {
      guest_group: {
        id: guestGroup.id,
        name: guestGroup.name,
        min_required: guestGroup.minRequired,
        max_allowed: guestGroup.maxAllowed,
        modifiers: guestGroup.modifiers.map((modifier) => ({
          id: modifier.id,
          name: modifier.name,
          price_cents: modifier.price,
        })),
      },
      ...groupClassification,
      modifiers,
    };
  }

  const groupAudits = GUEST_CATALOG.modifierGroups.map(auditGuestGroup);
  const groupAuditById = new Map(
    groupAudits.map((audit) => [String(audit.guest_group.id), audit]),
  );

  const matchedGroupIds = new Set<string>();
  for (const audit of groupAudits) {
    for (const choice of audit.choices) {
      if (choice.clover_group_id) matchedGroupIds.add(String(choice.clover_group_id));
    }
  }
  const cloverOnlyGroups = activeGroupCatalog
    .filter((group) => !matchedGroupIds.has(String(group.id)))
    .map((group) => ({
      clover_group_id: group.id,
      name: group.name,
      alternate_name: group.alternate_name,
      min_required: group.min_required,
      max_allowed: group.max_allowed,
      hidden: group.hidden,
      available: group.available,
      deleted: group.deleted,
      item_ids: group.item_ids,
      item_names: (group.item_ids as string[]).map((id) => built.itemNamesById.get(id) ?? id),
      modifiers: group.modifiers,
    }));

  /* ----------------------------- Toppings audit ---------------------------- */
  const placementEvidence = {
    left: [] as Array<Record<string, any>>,
    right: [] as Array<Record<string, any>>,
    whole: [] as Array<Record<string, any>>,
    half: [] as Array<Record<string, any>>,
  };
  for (const modifier of modifierEntries) {
    const tokens = detectTokens(
      modifier.group_name,
      modifier.name,
      modifier.alternate_name,
    );
    for (const token of ["left", "right", "whole", "half"] as const) {
      if (tokens.has(token)) {
        placementEvidence[token].push({
          clover_modifier_id: modifier.id,
          clover_modifier_name: modifier.name,
          price_cents: modifier.price_cents,
          group_id: modifier.group_id,
          group_name: modifier.group_name,
          hidden: modifier.hidden,
          available: modifier.available,
        });
      }
    }
  }

  function placementOf(modifier: Record<string, any>): string {
    const tokens = detectTokens(
      modifier.group_name,
      modifier.clover_modifier_name ?? modifier.name,
      modifier.alternate_name,
    );
    if (tokens.has("left")) return "left";
    if (tokens.has("right")) return "right";
    if (tokens.has("whole")) return "whole";
    if (tokens.has("half")) return "half";
    return "plain";
  }

  const toppingExpectedPrices: number[] = [
    PIZZA_TOPPING_PRICE_CENTS.small,
    PIZZA_TOPPING_PRICE_CENTS.large,
  ];
  const toppingAudits = PIZZA_TOPPINGS.map((topping) => {
    const classification = classifyCore({
      names: [topping.name],
      priceMatches: (candidate) =>
        candidate.priceCents != null &&
        toppingExpectedPrices.includes(candidate.priceCents),
      successReasons: ["same_name", "same_price"],
    }, modifierCandidates);

    const choicesWithPlacement = classification.choices.map((choice) => ({
      ...choice,
      placement: placementOf(choice),
      price_diff_cents: null,
    }));
    const byPlacement = (placement: string) =>
      choicesWithPlacement.filter((choice) => choice.placement === placement);

    return {
      guest_topping: {
        id: topping.id,
        name: topping.name,
        price_cents: {
          small: PIZZA_TOPPING_PRICE_CENTS.small,
          large: PIZZA_TOPPING_PRICE_CENTS.large,
        },
      },
      ...classification,
      choices: choicesWithPlacement,
      placements: {
        left: byPlacement("left"),
        right: byPlacement("right"),
        whole: byPlacement("whole"),
        half: byPlacement("half"),
        plain: byPlacement("plain"),
        has_left: byPlacement("left").length > 0,
        has_right: byPlacement("right").length > 0,
        has_whole: byPlacement("whole").length > 0,
        has_half: byPlacement("half").length > 0,
        has_plain: byPlacement("plain").length > 0,
      },
    };
  });

  function auditPseudoOption(
    guestId: string,
    guestName: string,
    guestPrices: number[],
    aliases: string[],
    pool: CandidateCore[] = modifierCandidates,
  ): Record<string, any> {
    const classification = classifyCore({
      names: [guestName],
      aliases,
      priceMatches: (candidate) =>
        candidate.priceCents != null && guestPrices.includes(candidate.priceCents),
      successReasons: ["same_name", "same_price"],
    }, pool);
    return {
      guest_option: {
        id: guestId,
        name: guestName,
        price_cents: guestPrices.length === 1 ? guestPrices[0] : guestPrices,
      },
      ...classification,
    };
  }

  const extraCheeseAudit = auditPseudoOption(
    "extra-cheese",
    "Extra Cheese",
    [PIZZA_EXTRA_CHEESE_CENTS.small, PIZZA_EXTRA_CHEESE_CENTS.large],
    ["extra cheese", "add extra cheese", "double cheese"],
  );
  const glutenFreeAudit = auditPseudoOption(
    "gluten-free",
    "Gluten Free",
    [PIZZA_GLUTEN_FREE_CENTS],
    ["gluten free", "gluten-free", "gf", "gluten free crust", "gluten free pizza"],
  );

  const temperatureGroups = activeGroupCatalog.filter((group) => {
    const norm = normalizeName(group.name);
    return /(temperature|temp|cook|doneness)/.test(norm);
  });
  const temperatureModifierPool = temperatureGroups.length > 0
    ? modifierCandidates.filter((candidate) =>
      temperatureGroups.some((group) => String(group.id) === String(candidate.payload.group_id))
    )
    : modifierCandidates;
  const burgerTemperatureAudits = BURGER_TEMPERATURES.map((temperature) =>
    auditPseudoOption(
      `burger-temperature:${temperature.id}`,
      temperature.name,
      [0],
      temperature.aliases,
      temperatureModifierPool,
    )
  );

  const sizeGroupAudits = groupAudits.filter((audit) =>
    normalizeName(audit.guest_group.name) === "size"
  );
  const sideGroupAudits = groupAudits.filter((audit) =>
    audit.guest_group.id === "sandwich-side" ||
    normalizeName(audit.guest_group.name).includes("side")
  );
  const requiredGroupAudits = groupAudits.filter(
    (audit) => Number(audit.guest_group.min_required) > 0,
  );

  const cloverSideGroups = activeGroupCatalog.filter((group) =>
    normalizeName(group.name).includes("side")
  ).map((group) => ({
    clover_group_id: group.id,
    name: group.name,
    min_required: group.min_required,
    max_allowed: group.max_allowed,
    hidden: group.hidden,
    available: group.available,
    modifiers: group.modifiers,
  }));

  return {
    generated_at: new Date().toISOString(),
    clover_catalog: {
      counts: catalog.counts,
      categories: cloverCategories,
      items: cloverItems,
      modifier_groups: catalog.modifier_groups,
      modifiers: catalog.modifiers,
    },
    guest_items: {
      sure: sureItems,
      not_sure: notSureItems,
      not_found: notFoundItems,
    },
    options: {
      groups: groupAudits,
      required_choices: requiredGroupAudits,
      sizes: {
        guest_groups: sizeGroupAudits,
        clover_groups_with_size_in_name: activeGroupCatalog
          .filter((group) => normalizeName(group.name).includes("size"))
          .map((group) => ({
            clover_group_id: group.id,
            name: group.name,
            min_required: group.min_required,
            max_allowed: group.max_allowed,
            hidden: group.hidden,
            available: group.available,
            modifiers: group.modifiers,
          })),
      },
      sides: {
        guest_groups: sideGroupAudits,
        clover_groups_with_side_in_name: cloverSideGroups,
      },
      toppings: {
        placement_support: {
          has_left: placementEvidence.left.length > 0,
          has_right: placementEvidence.right.length > 0,
          has_whole: placementEvidence.whole.length > 0,
          has_half: placementEvidence.half.length > 0,
          evidence: placementEvidence,
        },
        items: toppingAudits,
      },
      extra_cheese: extraCheeseAudit,
      gluten_free: glutenFreeAudit,
      burger_temperatures: {
        note:
          "Guest seed menu has no burger temperature modifier group; showing standard temperature targets and Clover temperature-like groups.",
        guest_menu_has_group: false,
        clover_temperature_groups: temperatureGroups,
        items: burgerTemperatureAudits,
      },
      clover_only_modifier_groups: cloverOnlyGroups,
    },
    clover_only: {
      items_not_in_guest_menu: cloverOnlyItems,
      ...suspicious,
    },
    summary: {
      guest_items: {
        total: GUEST_CATALOG.items.length,
        sure: sureItems.length,
        not_sure: notSureItems.length,
        not_found: notFoundItems.length,
      },
      options: {
        groups: groupAudits.length,
        toppings: toppingAudits.length,
        clover_only_modifier_groups: cloverOnlyGroups.length,
      },
      clover_only_items: cloverOnlyItems.length,
      suspicious_items: suspicious.suspicious_items.length,
    },
  };
}
