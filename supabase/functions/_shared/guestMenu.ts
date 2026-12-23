// Builds the guest menu from live Clover data using ONLY confirmed ID
// bindings in src/data/cloverMap.ts. There is no name matching or fuzzy
// fallback here.
//
// Rules:
// - Item/group/modifier must have a confirmed Clover ID and it must still
//   exist in Clover; otherwise the item is returned with available: false.
// - Clover price always wins for bound items/modifiers.
// - Renaming an item in Clover cannot break the binding because lookup is by
//   Clover ID only.
// - Unknown/unconfirmed groups or modifiers are omitted; if a required group
//   can no longer satisfy its minimum picks, the item is unavailable.

import { CLOVER_MAP, type CloverMap } from "../../../src/data/cloverMap.ts";
import {
  GUEST_CATALOG,
  type GuestCategory,
  type GuestItem,
  type GuestModifierGroup,
} from "./guestCatalog.ts";
import type {
  CloverItem,
  CloverMenuRaw,
  CloverModifier,
  CloverModifierGroup,
} from "./clover.ts";

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
}

export interface Modifier {
  id: string;
  name: string;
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
  includedToppings: string[];
}

export interface Item {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number | null;
  imageUrl: string;
  available: boolean;
  modifierGroupIds: string[];
  pizza?: PizzaItemConfig;
}

export interface MenuResponse {
  categories: Category[];
  items: Item[];
  modifierGroups: ModifierGroup[];
}

export interface ItemLink {
  cloverItemId: string;
  cloverItem: CloverItem;
  guestId: string | null;
}

export interface ModifierLink {
  cloverModifierId: string;
  cloverModifier: CloverModifier;
  name: string;
  price: number;
}

export interface CloverMenuLinks {
  items: Map<string, ItemLink>;
  modifiers: Map<string, ModifierLink>;
}

export interface MappedMenu {
  menu: MenuResponse;
  links: CloverMenuLinks;
}

function finitePrice(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function activeCloverGroup(group: CloverModifierGroup): boolean {
  return Boolean(group?.id) && !group.deleted && !group.hidden && group.available !== false;
}

function activeCloverModifier(modifier: CloverModifier): boolean {
  return (
    Boolean(modifier?.id) &&
    !modifier.deleted &&
    !modifier.hidden &&
    modifier.available !== false
  );
}

export function buildMappedMenu(
  raw: CloverMenuRaw,
  map: CloverMap = CLOVER_MAP,
): MappedMenu {
  const guestCategories: GuestCategory[] = [...GUEST_CATALOG.categories]
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const guestCategoryById = new Map(
    guestCategories.map((category) => [category.id, category]),
  );

  const cloverItemsById = new Map<string, CloverItem>();
  for (const item of raw.items) {
    if (item?.id && !cloverItemsById.has(item.id)) {
      cloverItemsById.set(item.id, item);
    }
  }

  // Merge /modifier_groups with groups embedded on items so confirmed IDs can
  // resolve even if only one representation carries the modifier list.
  const cloverGroupsById = new Map<string, CloverModifierGroup>();
  for (const group of raw.modifierGroups) {
    if (group?.id) {
      cloverGroupsById.set(group.id, {
        ...group,
        modifiers: group.modifiers?.elements
          ? { elements: [...group.modifiers.elements] }
          : group.modifiers,
      });
    }
  }
  for (const item of raw.items) {
    for (const embedded of item.modifierGroups?.elements ?? []) {
      if (!embedded?.id) continue;
      const existing = cloverGroupsById.get(embedded.id);
      if (!existing) {
        cloverGroupsById.set(embedded.id, {
          id: embedded.id,
          name: embedded.name,
          minRequired: embedded.minRequired,
          maxAllowed: embedded.maxAllowed,
          deleted: embedded.deleted,
          hidden: embedded.hidden,
          modifiers: embedded.modifiers
            ? { elements: [...(embedded.modifiers.elements ?? [])] }
            : undefined,
        });
      } else if (!(existing.modifiers?.elements?.length) && embedded.modifiers?.elements?.length) {
        cloverGroupsById.set(embedded.id, {
          ...existing,
          modifiers: { elements: [...embedded.modifiers.elements] },
        });
      }
    }
  }

  const cloverModifiersById = new Map<
    string,
    { modifier: CloverModifier; groupId: string; groupName: string }
  >();
  for (const group of cloverGroupsById.values()) {
    for (const modifier of group.modifiers?.elements ?? []) {
      if (modifier?.id && !cloverModifiersById.has(modifier.id)) {
        cloverModifiersById.set(modifier.id, {
          modifier,
          groupId: group.id,
          groupName: String(group.name ?? ""),
        });
      }
    }
  }

  const links: CloverMenuLinks = {
    items: new Map<string, ItemLink>(),
    modifiers: new Map<string, ModifierLink>(),
  };
  const outputGroups = new Map<string, ModifierGroup>();
  const outputGroupOrder: string[] = [];

  const buildGuestGroup = (guestGroup: GuestModifierGroup): ModifierGroup | null => {
    const existing = outputGroups.get(guestGroup.id);
    if (existing) return existing;

    const cloverGroupId = map.modifierGroups[guestGroup.id];
    if (!cloverGroupId) return null;
    const cloverGroup = cloverGroupsById.get(cloverGroupId);
    if (!cloverGroup || !activeCloverGroup(cloverGroup)) return null;

    const modifiers: Modifier[] = [];
    for (const guestModifier of guestGroup.modifiers) {
      const cloverModifierId = map.modifiers[guestModifier.id];
      if (!cloverModifierId) continue;
      const resolved = cloverModifiersById.get(cloverModifierId);
      if (!resolved || !activeCloverModifier(resolved.modifier)) continue;

      const price = finitePrice(resolved.modifier.price) ?? 0;
      const modifier: Modifier = {
        id: guestModifier.id,
        name: guestModifier.name,
        price,
      };
      if (!modifiers.some((entry) => entry.id === modifier.id)) {
        modifiers.push(modifier);
      }
      links.modifiers.set(guestModifier.id, {
        cloverModifierId,
        cloverModifier: resolved.modifier,
        name: modifier.name,
        price: modifier.price,
      });
    }
    if (modifiers.length === 0) return null;

    const cmin = Number(cloverGroup.minRequired);
    const cmax = Number(cloverGroup.maxAllowed);
    let minRequired = Number.isFinite(cmin) && cmin >= 0
      ? Math.round(cmin)
      : guestGroup.minRequired;
    let maxAllowed = Number.isFinite(cmax) && cmax > 0
      ? Math.round(cmax)
      : guestGroup.maxAllowed;
    if (maxAllowed < minRequired) maxAllowed = minRequired;
    if (minRequired > modifiers.length) {
      // Keep the group object so availability checks can see it cannot be
      // satisfied; item availability below will be false.
    }

    const output: ModifierGroup = {
      id: guestGroup.id,
      name: guestGroup.name,
      minRequired,
      maxAllowed,
      modifiers,
    };
    outputGroups.set(output.id, output);
    outputGroupOrder.push(output.id);
    return output;
  };

  const outputItems: Item[] = [];
  const originalOrder = new Map<string, number>();

  GUEST_CATALOG.items.forEach((guestItem, index) => {
    originalOrder.set(guestItem.id, index);

    const cloverId = map.items[guestItem.id];
    const cloverItem = cloverId ? cloverItemsById.get(cloverId) : undefined;
    const bindingExists = Boolean(cloverId && cloverItem && !cloverItem.deleted);

    if (bindingExists && cloverItem) {
      links.items.set(guestItem.id, {
        cloverItemId: cloverItem.id,
        cloverItem,
        guestId: guestItem.id,
      });
    }

    const itemGroupIds: string[] = [];
    let requiredGroupsOk = true;
    for (const groupId of guestItem.modifierGroupIds) {
      const guestGroup = GUEST_CATALOG.modifierGroups.find((group) => group.id === groupId);
      const built = guestGroup ? buildGuestGroup(guestGroup) : null;
      if (built) {
        if (!itemGroupIds.includes(built.id)) itemGroupIds.push(built.id);
        if (built.modifiers.length < built.minRequired) requiredGroupsOk = false;
      } else if (guestGroup && guestGroup.minRequired > 0) {
        requiredGroupsOk = false;
      }
    }

    const cloverPrice = cloverItem && !cloverItem.deleted
      ? cloverItem.priceType?.toUpperCase() === "VARIABLE"
        ? null
        : finitePrice(cloverItem.price) ?? guestItem.price
      : guestItem.price;
    const cloverAvailable = Boolean(
      bindingExists &&
        cloverItem &&
        !cloverItem.hidden &&
        cloverItem.available !== false,
    );
    const available = cloverAvailable && requiredGroupsOk;

    const name = cloverItem && !cloverItem.deleted && cloverItem.name?.trim()
      ? cloverItem.name.trim()
      : guestItem.name;
    const description = cloverItem && !cloverItem.deleted && cloverItem.description?.trim()
      ? cloverItem.description.trim()
      : guestItem.description;

    const item: Item = {
      id: guestItem.id,
      categoryId: guestCategoryById.has(guestItem.categoryId)
        ? guestItem.categoryId
        : "sides",
      name,
      description,
      price: cloverPrice,
      imageUrl: `/menu/${guestItem.id}.jpg`,
      available,
      modifierGroupIds: itemGroupIds,
    };
    if (guestItem.pizza) item.pizza = guestItem.pizza;
    outputItems.push(item);
  });

  const categoryOrder = new Map(guestCategories.map((category, idx) => [category.id, idx]));
  outputItems.sort((a, b) => {
    const aIdx = categoryOrder.get(a.categoryId) ?? 999;
    const bIdx = categoryOrder.get(b.categoryId) ?? 999;
    if (aIdx !== bIdx) return aIdx - bIdx;
    return (originalOrder.get(a.id) ?? 0) - (originalOrder.get(b.id) ?? 0);
  });

  const modifierGroups = outputGroupOrder
    .map((id) => outputGroups.get(id))
    .filter((group): group is ModifierGroup => Boolean(group));

  return {
    menu: {
      categories: guestCategories.map((category) => ({ ...category })),
      items: outputItems,
      modifierGroups,
    },
    links,
  };
}
