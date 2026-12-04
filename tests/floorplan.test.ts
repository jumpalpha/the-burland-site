import { describe, expect, it } from "vitest";
import { FLOOR_PLAN, areaSqFt, labelPoint, publicPlan, snap, validatePlan, type Pt } from "../src/lib/floorplan";

describe("floor plan", () => {
  it("measures rectangles and L-shapes in square feet", () => {
    expect(areaSqFt([[0, 0], [10, 0], [10, 20], [0, 20]])).toBe(200);
    const L: Pt[] = [[0, 0], [10, 0], [10, 10], [5, 10], [5, 20], [0, 20]];
    expect(areaSqFt(L)).toBe(150);
  });
  it("puts labels at the middle of a room", () => {
    expect(labelPoint([[0, 0], [10, 0], [10, 20], [0, 20]])).toEqual([5, 10]);
  });
  it("snaps to half a foot", () => {
    expect(snap(12.26)).toBe(12.5);
    expect(snap(12.24)).toBe(12);
  });
  it("ships a valid plan with unique room ids", () => {
    expect(validatePlan(FLOOR_PLAN)).toEqual([]);
  });
  it("keeps hidden levels and rooms off the public map", () => {
    const pub = publicPlan(FLOOR_PLAN);
    expect(pub.levels.every((l) => l.public)).toBe(true);
    expect(pub.levels.flatMap((l) => l.rooms).every((r) => r.public)).toBe(true);
    expect(pub.levels.some((l) => l.id === "basement")).toBe(false);
  });
  it("rejects broken files", () => {
    expect(validatePlan({})).not.toEqual([]);
    const dup = JSON.parse(JSON.stringify(FLOOR_PLAN));
    dup.levels[1].rooms[1].id = dup.levels[1].rooms[0].id;
    expect(validatePlan(dup).join(" ")).toMatch(/used twice/);
  });
});
