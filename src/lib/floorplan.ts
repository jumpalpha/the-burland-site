// Floor plan data and geometry helpers. The layout lives in floorplan.json (feet, front of the
// building at the top). Edit it with the owner editor at /owner/floor-plan, then replace the file.
import data from "./floorplan.json";

export type Pt = [number, number];
export type RoomKind = "room" | "bath" | "service" | "stairs" | "open";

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

export type ItemType = "queen" | "single" | "trundle" | "bunk" | "sofabed" | "lounge-chair" | "table-6" | "table-8" | "table-round" | "table-area" | "kitchen" | "entrance" | "entrance-accessible";

/** Furniture placed on a level. x, y is the center in feet; w and h are only used for table areas. */
export interface Item {
  id: string;
  type: ItemType;
  x: number;
  y: number;
  rot: number;
  w?: number;
  h?: number;
  label?: string;
  seats?: number;
}

export interface Level {
  id: string;
  name: string;
  public: boolean;
  outline: Pt[];
  rooms: Room[];
  items?: Item[];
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

/** Footprints in feet. Queen 60x80 in; hide-a-bed ~7 ft couch; banquet tables 30 in deep; 60 in rounds. */
export const ITEM_SPECS: Record<ItemType, { label: string; w: number; h: number; sleeps: number; seats: number }> = {
  queen: { label: "Queen bed", w: 5, h: 6.67, sleeps: 2, seats: 0 },
  single: { label: "Single bed", w: 3.25, h: 6.25, sleeps: 1, seats: 0 },
  trundle: { label: "Trundle bed", w: 3.25, h: 6.25, sleeps: 2, seats: 0 },
  bunk: { label: "Bunk bed", w: 3.5, h: 6.5, sleeps: 2, seats: 0 },
  sofabed: { label: "Hide-a-bed couch", w: 7, h: 3, sleeps: 2, seats: 0 },
  "lounge-chair": { label: "Lounge chair", w: 2.75, h: 3, sleeps: 0, seats: 1 },
  "table-6": { label: "6 ft table", w: 6, h: 2.5, sleeps: 0, seats: 6 },
  "table-8": { label: "8 ft table", w: 8, h: 2.5, sleeps: 0, seats: 8 },
  "table-round": { label: "60 in round table", w: 5, h: 5, sleeps: 0, seats: 8 },
  "table-area": { label: "Table area", w: 20, h: 12, sleeps: 0, seats: 0 },
  kitchen: { label: "Kitchen counter", w: 8, h: 2, sleeps: 0, seats: 0 },
  entrance: { label: "Entrance", w: 4, h: 2, sleeps: 0, seats: 0 },
  "entrance-accessible": { label: "Accessible entrance", w: 4, h: 2, sleeps: 0, seats: 0 },
};
export const ITEM_TYPES = Object.keys(ITEM_SPECS) as ItemType[];

/** Furniture whose size the owner can change (table areas, kitchen counters). */
export const RESIZABLE: ItemType[] = ["table-area", "kitchen"];

export function itemSize(it: Item): { w: number; h: number } {
  const spec = ITEM_SPECS[it.type];
  const sized = RESIZABLE.includes(it.type);
  const w = sized ? it.w ?? spec.w : spec.w;
  const h = sized ? it.h ?? spec.h : spec.h;
  return it.rot % 180 === 0 ? { w, h } : { w: h, h: w };
}

export const itemSeats = (it: Item) => (it.type === "table-area" ? it.seats ?? 0 : ITEM_SPECS[it.type].seats);

/** Beds, sleeping spots and table seats for the furniture whose center sits in this room.
 *  A suite also counts its bedrooms: rooms whose id starts with the suite's id plus a dash. */
export function roomTotals(level: Level, room: Room) {
  const parts = level.rooms.filter((r) => r.id === room.id || r.id.startsWith(room.id + "-"));
  const items = (level.items ?? []).filter((it) => parts.some((r) => inside([it.x, it.y], r.points)));
  const count = (t: ItemType) => items.filter((i) => i.type === t).length;
  const queens = count("queen"), singles = count("single"), trundles = count("trundle"), bunks = count("bunk"), sofabeds = count("sofabed");
  const tables = items.filter((i) => i.type.startsWith("table-") && i.type !== "table-area").length;
  const areas = items.filter((i) => i.type === "table-area").length;
  const sleeps = items.reduce((n, i) => n + ITEM_SPECS[i.type].sleeps, 0);
  // Lounge chairs are seating, not table seats.
  const seats = items.filter((i) => i.type !== "lounge-chair").reduce((n, i) => n + itemSeats(i), 0);
  const baths = parts.filter((r) => r.kind === "bath").length;
  return { queens, singles, trundles, bunks, sofabeds, tables, areas, sleeps, seats, baths };
}

/** "2 queen beds, 1 bunk bed, 1 hide-a-bed couch" style summary. */
export function bedSummary(t: { queens: number; singles?: number; trundles?: number; bunks?: number; sofabeds: number }): string {
  const one = (n: number | undefined, word: string, plural = word + "s") => (n ? `${n} ${n > 1 ? plural : word}` : "");
  return [
    one(t.queens, "queen bed"),
    one(t.singles, "single bed"),
    one(t.trundles, "trundle bed"),
    one(t.bunks, "bunk bed"),
    one(t.sofabeds, "hide-a-bed couch", "hide-a-bed couches"),
  ].filter(Boolean).join(", ");
}
export const KINDS: RoomKind[] = ["room", "bath", "service", "stairs", "open"];
export const KIND_LABEL: Record<RoomKind, string> = { room: "Room", bath: "Bathroom", service: "Hall / closet / service", stairs: "Stairs", open: "Open to below" };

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

export function inside([x, y]: Pt, pts: Pt[]): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function edgeDist([x, y]: Pt, pts: Pt[]): number {
  let d = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    const dx = x2 - x1, dy = y2 - y1, len = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len));
    d = Math.min(d, Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)));
  }
  return d;
}

/** Point to place a label: the centroid, unless the shape is L-shaped enough that the
 *  centroid lands near or outside an edge; then the roomiest spot inside the shape. */
export function labelPoint(points: Pt[]): Pt {
  const c = centroid(points);
  const b = bounds(points);
  let best: Pt = c, bestD = -1;
  const n = 24;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const p: Pt = [b.x0 + ((b.x1 - b.x0) * i) / n, b.y0 + ((b.y1 - b.y0) * j) / n];
    if (!inside(p, points)) continue;
    const d = edgeDist(p, points);
    if (d > bestD) { bestD = d; best = p; }
  }
  if (inside(c, points) && edgeDist(c, points) >= bestD * 0.6) return c;
  return best;
}

function centroid(points: Pt[]): Pt {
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
    (l.items ?? []).forEach((it, ii) => {
      const where = `${l.name || "Level"} › item ${ii + 1}`;
      if (!it.id) errs.push(`${where}: missing id.`);
      else if (ids.has(it.id)) errs.push(`${where}: id "${it.id}" is used twice.`);
      ids.add(it.id);
      if (!ITEM_TYPES.includes(it.type)) errs.push(`${where}: unknown furniture "${it.type}".`);
      if (![it.x, it.y, it.rot].every((n) => typeof n === "number" && Number.isFinite(n))) errs.push(`${where}: needs x, y and rot numbers.`);
    });
  });
  return errs;
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "room";

/** The suite (or space) a room belongs to: a bedroom "suite-1-bed-a" belongs to "suite-1". */
export function unitOf(room: Room, rooms: Room[]): string {
  let best = room.id;
  for (const r of rooms) if (r.id !== room.id && room.id.startsWith(r.id + "-") && r.id.length < best.length) best = r.id;
  return best;
}

const isUnit = (id: string, rooms: Room[]) => id.startsWith("suite") || rooms.some((r) => r.id !== id && r.id.startsWith(id + "-"));

/** Wall segments shared by two different units where at least one side is a suite. Drawn heavier. */
export function suiteWalls(rooms: Room[]): [Pt, Pt][] {
  const out: [Pt, Pt][] = [];
  const eps = 0.15;
  const units = rooms.map((r) => unitOf(r, rooms));
  const edges = (pts: Pt[]) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]] as [Pt, Pt]);
  for (let a = 0; a < rooms.length; a++) for (let b = a + 1; b < rooms.length; b++) {
    if (units[a] === units[b]) continue;
    if (!isUnit(units[a], rooms) && !isUnit(units[b], rooms)) continue;
    if (rooms[a].kind === "open" || rooms[b].kind === "open") continue;
    for (const [p1, p2] of edges(rooms[a].points)) for (const [q1, q2] of edges(rooms[b].points)) {
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.hypot(dx, dy);
      if (len < eps) continue;
      const ux = dx / len, uy = dy / len;
      // both q points must lie on p's line
      const off = (q: Pt) => Math.abs((q[0] - p1[0]) * uy - (q[1] - p1[1]) * ux);
      if (off(q1) > eps || off(q2) > eps) continue;
      const t = (q: Pt) => (q[0] - p1[0]) * ux + (q[1] - p1[1]) * uy;
      const lo = Math.max(0, Math.min(t(q1), t(q2))), hi = Math.min(len, Math.max(t(q1), t(q2)));
      if (hi - lo > 0.3) out.push([[p1[0] + ux * lo, p1[1] + uy * lo], [p1[0] + ux * hi, p1[1] + uy * hi]]);
    }
  }
  return out;
}

// ---- Snapping for the editor -------------------------------------------------------------

export const SNAP_TOL = 0.75; // feet: how close a drag must come to a wall line to lock onto it
export const GRID = 0.5;

/** Every wall line on a level (x values of vertical walls, y values of horizontal walls), leaving one room out. */
export function wallLines(level: Level, skipRoomId?: string | null): { xs: number[]; ys: number[] } {
  const xs = new Set<number>(), ys = new Set<number>();
  const add = (pts: Pt[]) => pts.forEach(([x, y]) => { xs.add(x); ys.add(y); });
  add(level.outline);
  level.rooms.forEach((r) => { if (r.id !== skipRoomId) add(r.points); });
  return { xs: [...xs], ys: [...ys] };
}

/** Lock onto the nearest wall line within tolerance, otherwise onto the half-foot grid. */
export function snapAxis(v: number, lines: number[], tol = SNAP_TOL): number {
  let best = v, bestD = tol;
  for (const l of lines) { const d = Math.abs(l - v); if (d < bestD) { bestD = d; best = l; } }
  return bestD < tol ? best : snap(v, GRID);
}

/** Shift that best lines any of `edges` up with a wall line; falls back to a half-foot step. */
export function snapShift(raw: number, edges: number[], lines: number[], tol = SNAP_TOL): number {
  let best = snap(raw, GRID), bestD = tol;
  for (const e of edges) for (const l of lines) {
    const d = Math.abs(e + raw - l);
    if (d < bestD) { bestD = d; best = l - e; }
  }
  return best;
}

/** Center for a piece of furniture so its sides sit against nearby walls. */
export function snapItem(it: Item, x: number, y: number, lines: { xs: number[]; ys: number[] }): Pt {
  const { w, h } = itemSize(it);
  const dx = snapShift(x, [-w / 2, w / 2], lines.xs) , dy = snapShift(y, [-h / 2, h / 2], lines.ys);
  return [dx, dy];
}

/** Put the whole plan on the half-foot grid. On each level, wall values within 0.6 ft of each other
 *  (and within 1 ft overall) merge into one line first, so nearly-touching walls meet cleanly.
 *  Walls already on the grid are never merged with each other.
 *  Shapes are kept; a room that would collapse is left as it was. Returns the new plan and how much moved. */
export function snapPlanToGrid(plan: FloorPlan): { plan: FloorPlan; moved: number } {
  const p: FloorPlan = JSON.parse(JSON.stringify(plan));
  const onGrid = (v: number) => Math.abs(v * 2 - Math.round(v * 2)) < 1e-9;
  const axisMap = (vals: number[]) => {
    const u = [...new Set(vals)].sort((a, b) => a - b);
    const count = new Map<number, number>();
    vals.forEach((v) => count.set(v, (count.get(v) ?? 0) + 1));
    const m = new Map<number, number>();
    let grp: number[] = [];
    const flush = () => {
      if (!grp.length) return;
      const ongrid = grp.filter(onGrid).sort((a, b) => count.get(b)! - count.get(a)!);
      const total = grp.reduce((s, v) => s + count.get(v)!, 0);
      const rep = ongrid.length ? ongrid[0] : snap(grp.reduce((s, v) => s + v * count.get(v)!, 0) / total);
      grp.forEach((v) => m.set(v, rep));
      grp = [];
    };
    // Two values that are both already on the grid are separate walls on purpose: never merge them.
    for (const v of u) {
      if (grp.length && (v - grp[grp.length - 1] > 0.6 || v - grp[0] > 1 || (onGrid(v) && grp.some(onGrid)))) flush();
      grp.push(v);
    }
    flush();
    return m;
  };
  let moved = 0;
  for (const l of p.levels) {
    const pts = [l.outline, ...l.rooms.map((r) => r.points)].flat();
    const mx = axisMap(pts.map((q) => q[0])), my = axisMap(pts.map((q) => q[1]));
    const fix = (ps: Pt[]): Pt[] => {
      const out: Pt[] = [];
      for (const [x, y] of ps) {
        const q: Pt = [mx.get(x)!, my.get(y)!];
        if (q[0] !== x || q[1] !== y) moved++;
        const last = out[out.length - 1];
        if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
      }
      if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
      return out;
    };
    const o = fix(l.outline); if (o.length >= 3) l.outline = o;
    for (const r of l.rooms) { const q = fix(r.points); if (q.length >= 3) r.points = q; }
    for (const it of l.items ?? []) {
      const nx = snap(it.x), ny = snap(it.y);
      if (nx !== it.x || ny !== it.y) moved++;
      it.x = nx; it.y = ny;
      if (it.w) it.w = snap(it.w);
      if (it.h) it.h = snap(it.h);
    }
  }
  return { plan: p, moved };
}
