// Floor plan data and geometry helpers. The layout lives in floorplan.json (feet, front of the
// building at the top). Edit it with the owner editor at /owner/floor-plan, then replace the file.
import data from "./floorplan.json";

export type Pt = [number, number];
export type RoomKind = "room" | "service" | "stairs" | "open";

export interface Room {
  id: string;
  name: string;
  kind: RoomKind;
  points: Pt[];
  photos: string[];
  capacity?: string;
  sleeps?: string;
  notes: string;
  confirmed: boolean;
  public: boolean;
}

export interface Level {
  id: string;
  name: string;
  public: boolean;
  outline: Pt[];
  rooms: Room[];
}

export interface FloorPlan {
  version: number;
  updated: string;
  source: string;
  width: number;
  depth: number;
  levels: Level[];
}

export const FLOOR_PLAN = data as FloorPlan;
export const KINDS: RoomKind[] = ["room", "service", "stairs", "open"];
export const KIND_LABEL: Record<RoomKind, string> = { room: "Room", service: "Hall / service", stairs: "Stairs", open: "Open to below" };

/** Square feet of a polygon (shoelace), rounded to the nearest 5. */
export function areaSqFt(points: Pt[]): number {
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.round(Math.abs(a) / 2 / 5) * 5;
}

/** Point to place a label: the polygon's area centroid (falls back to the vertex average). */
export function labelPoint(points: Pt[]): Pt {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    const f = x1 * y2 - x2 * y1;
    a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f;
  }
  if (Math.abs(a) < 1e-6) {
    const n = points.length || 1;
    return [points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

export function bounds(points: Pt[]) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Snap a value to the nearest half foot. */
export const snap = (v: number, step = 0.5) => Math.round(v / step) * step;

export const toPath = (points: Pt[]) => points.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ") + " Z";

/** What visitors see: public levels and public rooms only. */
export function publicPlan(plan: FloorPlan): FloorPlan {
  return { ...plan, levels: plan.levels.filter((l) => l.public).map((l) => ({ ...l, rooms: l.rooms.filter((r) => r.public) })) };
}

const isPt = (p: unknown): p is Pt => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Number.isFinite(n));

/** Checks an imported file. Returns a list of problems (empty when the file is usable). */
export function validatePlan(p: unknown): string[] {
  const errs: string[] = [];
  const plan = p as FloorPlan;
  if (!plan || typeof plan !== "object" || !Array.isArray(plan.levels)) return ["This isn't a Burland floor plan file."];
  const ids = new Set<string>();
  plan.levels.forEach((l, li) => {
    if (!l.id || !l.name) errs.push(`Level ${li + 1} needs an id and a name.`);
    if (!Array.isArray(l.outline) || l.outline.length < 3 || !l.outline.every(isPt)) errs.push(`${l.name || `Level ${li + 1}`}: outline needs at least 3 points.`);
    (l.rooms || []).forEach((r, ri) => {
      const where = `${l.name || "Level"} › ${r.name || `room ${ri + 1}`}`;
      if (!r.id) errs.push(`${where}: missing id.`);
      else if (ids.has(r.id)) errs.push(`${where}: id "${r.id}" is used twice.`);
      ids.add(r.id);
      if (!Array.isArray(r.points) || r.points.length < 3 || !r.points.every(isPt)) errs.push(`${where}: needs at least 3 corner points.`);
      if (!KINDS.includes(r.kind)) errs.push(`${where}: unknown kind "${r.kind}".`);
    });
  });
  return errs;
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "room";
