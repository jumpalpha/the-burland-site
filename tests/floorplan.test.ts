import { describe, expect, it } from "vitest";
import { FLOOR_PLAN, areaSqFt, bedSummary, labelPoint, publicPlan, roomTotals, snap, validatePlan, type Level, type Pt } from "../src/lib/floorplan";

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
    expect(pub.levels.find((l) => l.id === "basement")?.rooms.some((r) => r.id === "mechanical") ?? false).toBe(false);
  });
  it("rejects broken files", () => {
    expect(validatePlan({})).not.toEqual([]);
    const dup = JSON.parse(JSON.stringify(FLOOR_PLAN));
    dup.levels[1].rooms[1].id = dup.levels[1].rooms[0].id;
    expect(validatePlan(dup).join(" ")).toMatch(/used twice/);
  });

  it("counts beds and seats inside a room, including a suite's bedrooms", () => {
    const sq = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const room = (id: string, points: Pt[]) => ({ id, name: id, kind: "room" as const, points, photos: [], notes: "", confirmed: false, public: true });
    const level: Level = {
      id: "t", name: "t", public: true, outline: sq(0, 0, 40, 20),
      rooms: [room("suite-1", sq(0, 0, 20, 20)), room("suite-1-bed-a", sq(20, 0, 30, 20)), room("hall", sq(30, 0, 40, 20))],
      items: [
        { id: "q1", type: "queen", x: 5, y: 5, rot: 0 },
        { id: "q2", type: "queen", x: 25, y: 5, rot: 90 },
        { id: "s1", type: "sofabed", x: 10, y: 15, rot: 0 },
        { id: "b1", type: "bunk", x: 12, y: 5, rot: 0 },
        { id: "t2", type: "trundle", x: 15, y: 5, rot: 0 },
        { id: "g1", type: "single", x: 17, y: 5, rot: 0 },
        { id: "l1", type: "lounge-chair", x: 3, y: 15, rot: 0 },
        { id: "t1", type: "table-round", x: 35, y: 10, rot: 0 },
        { id: "a1", type: "table-area", x: 35, y: 10, rot: 0, seats: 40 },
      ],
    };
    const suite = roomTotals(level, level.rooms[0]);
    expect(suite).toMatchObject({ queens: 2, singles: 1, trundles: 1, bunks: 1, sofabeds: 1, sleeps: 11, seats: 0 });
    expect(bedSummary(suite)).toBe("2 queen beds, 1 single bed, 1 trundle bed, 1 bunk bed, 1 hide-a-bed couch");
    expect(roomTotals(level, level.rooms[1])).toMatchObject({ queens: 1, sleeps: 2 });
    expect(roomTotals(level, level.rooms[2])).toMatchObject({ tables: 1, areas: 1, seats: 48 });
  });
  it("rejects unknown furniture", () => {
    const bad = JSON.parse(JSON.stringify(FLOOR_PLAN));
    bad.levels[1].items = [{ id: "x1", type: "piano", x: 1, y: 1, rot: 0 }];
    expect(validatePlan(bad).join(" ")).toMatch(/unknown furniture/);
  });
});

describe("suite walls", () => {
  it("draws only walls between different suites or a suite and a shared space", async () => {
    const { suiteWalls } = await import("../src/lib/floorplan");
    const sq = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const room = (id: string, points: [number, number][]) => ({ id, name: id, kind: "room" as const, points, photos: [], notes: "", confirmed: false, public: true });
    const rooms = [room("suite-1", sq(0, 0, 10, 10)), room("suite-1-bed", sq(10, 0, 20, 10)), room("suite-2", sq(0, 10, 20, 20))];
    const walls = suiteWalls(rooms);
    // suite-1 | suite-1-bed share x=10 but same suite: not drawn. Both touch suite-2 along y=10.
    expect(walls.every(([a, b]) => a[1] === 10 && b[1] === 10)).toBe(true);
    expect(walls.length).toBe(2);
  });
});

describe("snapping", () => {
  it("locks onto a nearby wall line, otherwise the half-foot grid", async () => {
    const { snapAxis, snapShift } = await import("../src/lib/floorplan");
    expect(snapAxis(25.2, [0, 25.5, 51])).toBe(25.5);
    expect(snapAxis(12.2, [0, 25.5, 51])).toBe(12);
    // moving a room whose edges are at 0 and 10 by ~15.3 lines its right edge up with the wall at 25.5
    expect(snapShift(15.3, [0, 10], [25.5])).toBe(15.5);
    expect(snapShift(3.3, [0, 10], [25.5])).toBe(3.5);
  });
});

describe("kitchen counter", () => {
  it("is 8 x 2 ft by default, resizable, and turns with the piece", async () => {
    const { itemSize } = await import("../src/lib/floorplan");
    expect(itemSize({ id: "k", type: "kitchen", x: 0, y: 0, rot: 0 })).toEqual({ w: 8, h: 2 });
    expect(itemSize({ id: "k", type: "kitchen", x: 0, y: 0, rot: 90, w: 12, h: 2.5 })).toEqual({ w: 2.5, h: 12 });
  });
});

describe("snap all to grid", () => {
  it("merges nearly-touching walls, snaps furniture, keeps shapes, and leaves gridded plans alone", async () => {
    const { snapPlanToGrid, FLOOR_PLAN: base } = await import("../src/lib/floorplan");
    const p = JSON.parse(JSON.stringify(base));
    const up = p.levels.find((l: { id: string }) => l.id === "upper");
    up.rooms[0].points[0] = [13.7, 0.2];
    up.rooms.push({ id: "x-hall", name: "x", kind: "service", points: [[24.5, 17.7], [29.3, 17.7], [29.3, 79.6], [24.5, 79.6]], photos: [], notes: "", confirmed: false, public: true });
    up.items = [{ id: "q", type: "queen", x: 25.3, y: 7.8, rot: 0 }];
    const { plan, moved } = snapPlanToGrid(p);
    const u = plan.levels.find((l: { id: string }) => l.id === "upper")!;
    expect(u.rooms[0].points[0]).toEqual([13.5, 0]);
    expect(u.rooms.find((r: { id: string }) => r.id === "x-hall")!.points).toEqual([[24.5, 18], [29.5, 18], [29.5, 80], [24.5, 80]]);
    expect(u.items![0]).toMatchObject({ x: 25.5, y: 8 });
    expect(moved).toBeGreaterThan(0);
    // Already-gridded rooms (including walls only 6 in apart) are left exactly as they are.
    const again = snapPlanToGrid(base).plan;
    expect(again.levels.map((l) => l.rooms.map((r) => r.points))).toEqual(base.levels.map((l) => l.rooms.map((r) => r.points)));
  });
});
