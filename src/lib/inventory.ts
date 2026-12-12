// Room inventory: what's in each room and where to find it (Drawer 1, Cupboard 2, Closet 1 - Shelf 3…).
// Items link to floor plan rooms by room id, so renaming a room on the map keeps its items.
// Kitchen is the first category; add more (linens, bath, games…) in the owner editor, no code change.
// The live copy lives in Supabase (inventory_* RPCs); inventory.json is the fallback the site is built with.
import data from "./inventory.json";

export interface InvCategory {
  id: string;
  name: string;
}

export interface InvItem {
  id: string;
  /** Floor plan room id, e.g. "suite-rear" (Bear Den). */
  room: string;
  /** Category id, e.g. "kitchen". */
  category: string;
  /** Where it's kept: "Drawer 1", "Cupboard 3", "Closet 1 - Shelf 2", "Countertop". */
  spot: string;
  /** Short label for the spot's contents, e.g. "Silverware". Used on printed labels. */
  group?: string;
  name: string;
  qty: number;
  /** Shown to guests. */
  notes?: string;
  /** Owner only: setup or restocking notes. */
  ownerNotes?: string;
  /** Guests see it on the floor plan. */
  public: boolean;
  /** Room isn't open yet; hidden from guests. */
  planned: boolean;
}

export interface Inventory {
  version: number;
  updated: string;
  categories: InvCategory[];
  items: InvItem[];
}

export const INVENTORY = data as Inventory;

/** What guests may see: public items in rooms that are open. Owner notes are dropped. */
export function publicInventory(inv: Inventory): Inventory {
  return {
    ...inv,
    items: inv.items.filter((i) => i.public && !i.planned).map(({ ownerNotes: _o, ...rest }) => rest),
  };
}

const KIND_ORDER = ["drawer", "cupboard", "cabinet", "countertop", "counter", "closet", "shelf", "wall"];

/** Drawer 1 … Drawer 8, Cupboard 1 …, Countertop, Closet 1 - Shelf 1 …, Wall; anything new after, A–Z. */
export function compareSpots(a: string, b: string): number {
  const rank = (s: string) => {
    const i = KIND_ORDER.findIndex((k) => s.toLowerCase().startsWith(k));
    return i < 0 ? KIND_ORDER.length : i;
  };
  return rank(a) - rank(b) || a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

export interface SpotGroup {
  spot: string;
  /** Distinct group labels in this spot, in item order. */
  labels: string[];
  items: InvItem[];
}

/** One room's items in a category (or all categories), grouped by storage spot in a sensible order. */
export function roomSpots(inv: Inventory, roomId: string, category?: string): SpotGroup[] {
  const map = new Map<string, InvItem[]>();
  for (const it of inv.items) {
    if (it.room !== roomId || (category && it.category !== category)) continue;
    const list = map.get(it.spot) ?? [];
    list.push(it);
    map.set(it.spot, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => compareSpots(a, b))
    .map(([spot, items]) => ({ spot, items, labels: [...new Set(items.map((i) => i.group).filter((g): g is string => !!g))] }));
}

/** Category ids that have items in this room, in the inventory's category order. */
export function roomCategories(inv: Inventory, roomId: string): InvCategory[] {
  const used = new Set(inv.items.filter((i) => i.room === roomId).map((i) => i.category));
  return inv.categories.filter((c) => used.has(c.id));
}

/** Rooms (ids) that have any items. */
export function stockedRooms(inv: Inventory): string[] {
  return [...new Set(inv.items.map((i) => i.room))];
}

export const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";

/** A new id no other item uses. */
export function newItemId(inv: Inventory, room: string): string {
  const used = new Set(inv.items.map((i) => i.id));
  let n = inv.items.length + 1;
  while (used.has(`${room}-${n}`)) n++;
  return `${room}-${n}`;
}

/** Problems that would make the inventory unsafe to save. Empty means OK. */
export function validateInventory(v: unknown): string[] {
  const errs: string[] = [];
  const inv = v as Inventory;
  if (!inv || typeof inv !== "object" || !Array.isArray(inv.items) || !Array.isArray(inv.categories)) return ["Not a Burland inventory."];
  const cats = new Set(inv.categories.map((c) => c.id));
  if (cats.size !== inv.categories.length) errs.push("Two categories share an id.");
  const ids = new Set<string>();
  inv.items.forEach((it, n) => {
    const where = `Item ${n + 1}${it?.name ? ` (${it.name})` : ""}`;
    if (!it || typeof it !== "object") { errs.push(`${where} is empty.`); return; }
    if (!it.id || ids.has(it.id)) errs.push(`${where} has a missing or repeated id.`);
    ids.add(it.id);
    if (!it.room) errs.push(`${where} has no room.`);
    if (!cats.has(it.category)) errs.push(`${where} has an unknown category.`);
    if (!it.name?.trim()) errs.push(`${where} has no name.`);
    if (!it.spot?.trim()) errs.push(`${where} has no storage spot.`);
    if (typeof it.qty !== "number" || !(it.qty >= 0)) errs.push(`${where} has a bad quantity.`);
  });
  return errs;
}
