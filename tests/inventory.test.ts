import { describe, expect, it } from "vitest";
import { FLOOR_PLAN } from "../src/lib/floorplan";
import { INVENTORY, compareSpots, publicInventory, roomSpots, stockedRooms, validateInventory } from "../src/lib/inventory";

describe("room inventory", () => {
  it("starting list is valid", () => {
    expect(validateInventory(INVENTORY)).toEqual([]);
    expect(INVENTORY.items).toHaveLength(5 * 90 + 63);
  });

  it("every item links to a room on the floor plan", () => {
    const ids = new Set(FLOOR_PLAN.levels.flatMap((l) => l.rooms.map((r) => r.id)));
    for (const id of stockedRooms(INVENTORY)) expect(ids.has(id), id).toBe(true);
  });

  it("guest kitchens and the serving kitchen have the right counts", () => {
    const n = (room: string) => INVENTORY.items.filter((i) => i.room === room).length;
    for (const r of ["suite-rear", "suite-1", "kitchen", "suite-2", "suite-1-bed-a"]) expect(n(r)).toBe(90);
    expect(n("prep-kitchen")).toBe(63);
  });

  it("guests don't see planned rooms or owner notes", () => {
    const pub = publicInventory(INVENTORY);
    expect(pub.items.some((i) => i.room === "suite-2" || i.room === "suite-1-bed-a")).toBe(false);
    expect(pub.items.some((i) => "ownerNotes" in i)).toBe(false);
    expect(pub.items.filter((i) => i.room === "suite-rear")).toHaveLength(90);
  });

  it("spots sort drawers, cupboards, counter, closet shelves, then wall", () => {
    const order = roomSpots(INVENTORY, "suite-rear").map((s) => s.spot);
    expect(order.slice(0, 3)).toEqual(["Drawer 1", "Drawer 2", "Drawer 3"]);
    expect(order.indexOf("Cupboard 1")).toBeGreaterThan(order.indexOf("Drawer 8"));
    expect(order.at(-1)).toBe("Wall by exit");
    expect(compareSpots("Drawer 10", "Drawer 9")).toBeGreaterThan(0);
  });

  it("rejects bad data", () => {
    expect(validateInventory({})).not.toEqual([]);
    const dup = { ...INVENTORY, items: [INVENTORY.items[0], INVENTORY.items[0]] };
    expect(validateInventory(dup).length).toBeGreaterThan(0);
  });
});
