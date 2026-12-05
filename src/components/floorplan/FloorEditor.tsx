"use client";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { PlanSvg } from "./PlanSvg";
import { FloorMap } from "./FloorMap";
import { PHOTOS } from "@/lib/content";
import { changePasscode, getLivePlan, rememberPasscode, savePlan, savedPasscode } from "@/lib/floorplanLive";
import {
  FLOOR_PLAN, ITEM_SPECS, ITEM_TYPES, RESIZABLE, KINDS, KIND_LABEL, areaSqFt, bedSummary, bounds, itemSize, labelPoint, publicPlan, roomTotals, slug, snap, snapAxis, snapItem, snapPlanToGrid, snapShift, validatePlan, wallLines,
  type FloorPlan, type Item, type ItemType, type Pt, type Room, type RoomKind,
} from "@/lib/floorplan";

const DRAFT_KEY = "burland-floorplan-draft";
const BACKUPS_KEY = "burland-floorplan-backups";

/** Keep up to 10 earlier versions of the owner's drawing in this browser. Never throws. */
function backup(plan: unknown) {
  try {
    const list: { at: string; plan: unknown }[] = JSON.parse(localStorage.getItem(BACKUPS_KEY) || "[]");
    const s = JSON.stringify(plan);
    if (list.length && JSON.stringify(list[0].plan) === s) return;
    list.unshift({ at: new Date().toISOString(), plan });
    localStorage.setItem(BACKUPS_KEY, JSON.stringify(list.slice(0, 10)));
  } catch {}
}
function readBackups(): { at: string; plan: FloorPlan }[] {
  try { return (JSON.parse(localStorage.getItem(BACKUPS_KEY) || "[]") as { at: string; plan: FloorPlan }[]).filter((b) => !validatePlan(b.plan).length); } catch { return []; }
}
// Fingerprint of the published plan, so a draft made against an older version isn't loaded over a newer one.
const fingerprint = (p: FloorPlan) => { const t = JSON.stringify(p); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h); };
const ROOM_PHOTOS = PHOTOS.filter((p) => p.group !== "Area" && p.group !== "Restoration");
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

type Drag =
  | { kind: "vertex"; roomId: string | null; index: number }
  | { kind: "move"; roomId: string; start: Pt; orig: Pt[] }
  | { kind: "item"; itemId: string; start: Pt; orig: Pt };

export function FloorEditor() {
  const [plan, setPlan] = useState<FloorPlan>(() => clone(FLOOR_PLAN));
  const [site, setSite] = useState<FloorPlan>(() => clone(FLOOR_PLAN));
  const [publishing, setPublishing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [levelId, setLevelId] = useState("main");
  const [sel, setSel] = useState<string | null>(null);
  const [vtx, setVtx] = useState<number | null>(null);
  const [selItem, setSelItem] = useState<string | null>(null);
  const [outlineMode, setOutlineMode] = useState(false);
  const [preview, setPreview] = useState(false);
  const [snapOn, setSnapOn] = useState(true);
  const [gridOn, setGridOn] = useState(true);
  const [msg, setMsg] = useState("");
  const [siteChanged, setSiteChanged] = useState(false);
  const [backups, setBackups] = useState<{ at: string; plan: FloorPlan }[]>([]);
  const history = useRef<FloorPlan[]>([]);
  const drag = useRef<Drag | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Your drawing always wins: load the saved draft (even if the website changed since), back it up first,
  // and keep saving while editing. Nothing here ever deletes a drawing.
  useEffect(() => {
    let alive = true;
    (async () => {
      const live = await getLivePlan();
      if (!alive) return;
      const current = live ?? FLOOR_PLAN;
      setSite(clone(current));
      let ok = true;
      let usedDraft = false;
      try {
        const d = localStorage.getItem(DRAFT_KEY);
        if (d) {
          const saved = JSON.parse(d);
          const p = saved?.plan ?? saved;
          backup(p);
          if (!validatePlan(p).length) {
            if (JSON.stringify(p) !== JSON.stringify(current)) { setPlan(p); usedDraft = true; if (saved?.base !== fingerprint(current)) setSiteChanged(true); }
          } else ok = false; // unreadable draft: leave it untouched in storage (and in backups)
        }
      } catch { ok = false; }
      if (!usedDraft) setPlan(clone(current));
      setBackups(readBackups());
      setLoaded(ok);
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ base: fingerprint(site), plan })); } catch {}
  }, [plan, loaded, site]);

  const level = plan.levels.find((l) => l.id === levelId) ?? plan.levels[0];
  const room = level.rooms.find((r) => r.id === sel) ?? null;
  const item = (level.items ?? []).find((i) => i.id === selItem) ?? null;
  const isDirty = JSON.stringify(plan) !== JSON.stringify(site);
  const unconfirmed = plan.levels.reduce((n, l) => n + l.rooms.filter((r) => !r.confirmed).length, 0);

  const flash = (m: string) => { setMsg(m); window.setTimeout(() => setMsg(""), 2600); };
  const commit = (fn: (p: FloorPlan) => void) => {
    setPlan((prev) => { history.current.push(prev); if (history.current.length > 80) history.current.shift(); const next = clone(prev); fn(next); return next; });
  };
  const undo = () => { const prev = history.current.pop(); if (prev) setPlan(prev); };
  const editRoom = (fn: (r: Room) => void) => commit((p) => { const r = p.levels.find((l) => l.id === level.id)?.rooms.find((x) => x.id === sel); if (r) fn(r); });

  const toFeet = (e: { clientX: number; clientY: number }): Pt => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const m = svg.getScreenCTM(); if (!m) return [0, 0];
    const p = pt.matrixTransform(m.inverse());
    return [p.x, p.y];
  };

  // Dragging: one history entry per drag, then live updates without new entries.
  const startDrag = (d: Drag, e: RPointerEvent) => {
    history.current.push(clone(plan));
    drag.current = d;
    svgRef.current?.setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current; if (!d) return;
    const [x, y] = toFeet(e);
    setPlan((prev) => {
      const next = clone(prev);
      const lv = next.levels.find((l) => l.id === level.id)!;
      if (d.kind === "vertex") {
        const pts = d.roomId ? lv.rooms.find((r) => r.id === d.roomId)?.points : lv.outline;
        if (pts && snapOn) {
          // Lock onto other rooms' walls and this room's other corners, else the half-foot grid.
          const lines = wallLines(lv, d.roomId);
          if (d.roomId) pts.forEach(([px, py], i) => { if (i !== d.index) { lines.xs.push(px); lines.ys.push(py); } });
          pts[d.index] = [snapAxis(x, lines.xs), snapAxis(y, lines.ys)];
        } else if (pts) pts[d.index] = [snap(x, 0.1), snap(y, 0.1)];
      } else if (d.kind === "item") {
        const it = (lv.items ?? []).find((i) => i.id === d.itemId);
        if (it) {
          const cx = d.orig[0] + x - d.start[0], cy = d.orig[1] + y - d.start[1];
          [it.x, it.y] = snapOn ? snapItem(it, cx, cy, wallLines(lv)) : [snap(cx, 0.1), snap(cy, 0.1)];
          // Keep furniture inside the building; entrance markers may sit on or outside the wall.
          if (!it.type.startsWith("entrance")) {
            const ob = bounds(lv.outline), { w, h } = itemSize(it);
            it.x = Math.min(Math.max(it.x, ob.x0 + w / 2), ob.x1 - w / 2);
            it.y = Math.min(Math.max(it.y, ob.y0 + h / 2), ob.y1 - h / 2);
          }
        }
      } else {
        const r = lv.rooms.find((r) => r.id === d.roomId);
        if (r) {
          const lines = wallLines(lv, r.id);
          const rawX = x - d.start[0], rawY = y - d.start[1];
          const dx = snapOn ? snapShift(rawX, d.orig.map((p) => p[0]), lines.xs) : snap(rawX, 0.1);
          const dy = snapOn ? snapShift(rawY, d.orig.map((p) => p[1]), lines.ys) : snap(rawY, 0.1);
          r.points = d.orig.map(([px, py]) => [px + dx, py + dy]);
        }
      }
      return next;
    });
  };
  const endDrag = () => { drag.current = null; };

  const editItem = (fn: (i: Item) => void) => commit((p) => { const it = p.levels.find((l) => l.id === level.id)?.items?.find((x) => x.id === selItem); if (it) fn(it); });
  const rotateItem = () => editItem((i) => { i.rot = (i.rot + 90) % 360; });
  const deleteItem = () => { if (!item) return; commit((p) => { const l = p.levels.find((l) => l.id === level.id)!; l.items = (l.items ?? []).filter((i) => i.id !== item.id); }); setSelItem(null); };
  const newItemId = (type: ItemType, p: FloorPlan) => {
    const all = new Set(p.levels.flatMap((l) => [...l.rooms.map((r) => r.id), ...(l.items ?? []).map((i) => i.id)]));
    let n = 1; while (all.has(`${type}-${n}`)) n++;
    return `${type}-${n}`;
  };
  const addItem = (type: ItemType) => {
    // Drop it in the selected room, or next to the selected piece, or mid-building.
    const [cx, cy] = room ? labelPoint(room.points) : item ? [item.x + 3, item.y + 3] as Pt : (() => { const b = bounds(level.outline); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2] as Pt; })();
    const id = newItemId(type, plan);
    commit((p) => { const l = p.levels.find((l) => l.id === level.id)!; (l.items ??= []).push({ id, type, x: snap(cx), y: snap(cy), rot: 0 }); });
    setSelItem(id); setSel(null); setVtx(null); setOutlineMode(false);
  };
  const duplicateItem = () => {
    if (!item) return;
    const id = newItemId(item.type, plan);
    commit((p) => { const l = p.levels.find((l) => l.id === level.id)!; (l.items ??= []).push({ ...clone(item), id, x: item.x + 2, y: item.y + 2 }); });
    setSelItem(id);
  };

  const onKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); const prev = history.current.pop(); if (prev) setPlan(prev); return; }
    const typing = e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (typing || !selItem) return;
    if (e.key === "r" || e.key === "R") { e.preventDefault(); rotateItem(); }
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); deleteItem(); }
  };
  useEffect(() => { window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [onKey]);

  const addRoom = () => {
    const b = bounds(level.outline);
    const cx = snap((b.x0 + b.x1) / 2), cy = snap((b.y0 + b.y1) / 2);
    let id = "new-room", n = 2;
    const all = new Set(plan.levels.flatMap((l) => l.rooms.map((r) => r.id)));
    while (all.has(id)) id = `new-room-${n++}`;
    commit((p) => { p.levels.find((l) => l.id === level.id)!.rooms.push({ id, name: "New room", kind: "room", points: [[cx - 5, cy - 5], [cx + 5, cy - 5], [cx + 5, cy + 5], [cx - 5, cy + 5]], photos: [], notes: "", confirmed: false, public: level.public }); });
    setSel(id); setVtx(null); setOutlineMode(false);
  };
  const deleteRoom = () => { if (!room || !window.confirm(`Delete "${room.name}"? You can undo with Ctrl+Z.`)) return; commit((p) => { const l = p.levels.find((l) => l.id === level.id)!; l.rooms = l.rooms.filter((r) => r.id !== room.id); }); setSel(null); };
  const duplicateRoom = () => {
    if (!room) return;
    const all = new Set(plan.levels.flatMap((l) => l.rooms.map((r) => r.id)));
    let id = `${room.id}-copy`, n = 2; while (all.has(id)) id = `${room.id}-copy-${n++}`;
    commit((p) => { const l = p.levels.find((l) => l.id === level.id)!; l.rooms.push({ ...clone(room), id, name: `${room.name} (copy)`, points: room.points.map(([x, y]) => [x + 3, y + 3] as Pt) }); });
    setSel(id);
  };
  const pts = outlineMode ? level.outline : room?.points;
  const setPts = (fn: (p: Pt[]) => Pt[]) => commit((p) => { const l = p.levels.find((l) => l.id === level.id)!; if (outlineMode) l.outline = fn(l.outline); else { const r = l.rooms.find((r) => r.id === sel); if (r) r.points = fn(r.points); } });
  const addCorner = () => { if (!pts) return; const i = vtx ?? pts.length - 1; const a = pts[i], b = pts[(i + 1) % pts.length]; setPts((p) => { const q = [...p]; q.splice(i + 1, 0, [snap((a[0] + b[0]) / 2), snap((a[1] + b[1]) / 2)]); return q; }); setVtx(i + 1); };
  const removeCorner = () => { if (!pts || vtx === null || pts.length <= 3) return; setPts((p) => p.filter((_, i) => i !== vtx)); setVtx(null); };

  const download = () => {
    const out = { ...plan, updated: new Date().toISOString().slice(0, 10) };
    const blob = new Blob([JSON.stringify(out, null, 2) + "\n"], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "floorplan.json"; a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const copy = async () => { try { await navigator.clipboard.writeText(JSON.stringify({ ...plan, updated: new Date().toISOString().slice(0, 10) }, null, 2)); flash("Copied. Paste it to Claude to publish."); } catch { flash("Couldn't copy. Use Download instead."); } };
  const importFile = async (f: File) => {
    try { const p = JSON.parse(await f.text()); const errs = validatePlan(p); if (errs.length) { window.alert(errs.slice(0, 8).join("\n")); return; } backup(plan); setBackups(readBackups()); history.current.push(plan); setPlan(p); setSel(null); flash("File loaded."); }
    catch { window.alert("That file couldn't be read as JSON."); }
  };
  const publish = async () => {
    const errs = validatePlan(plan);
    if (errs.length) { window.alert("Fix these first:\n" + errs.slice(0, 8).join("\n")); return; }
    let pass = savedPasscode();
    if (!pass) { pass = (window.prompt("Owner passcode") || "").trim(); if (!pass) return; }
    setPublishing(true);
    const out = { ...plan, updated: new Date().toISOString().slice(0, 10) };
    try {
      await savePlan(pass, out);
      rememberPasscode(pass);
      backup(plan); setBackups(readBackups());
      setPlan(out); setSite(clone(out)); setSiteChanged(false);
      flash("Saved. It's live on the website now.");
    } catch (e) {
      const m = (e as Error).message || "";
      if (/match/i.test(m)) rememberPasscode("");
      window.alert("Not published: " + (m || "couldn't reach the server. Your drawing is still saved in this browser."));
    }
    setPublishing(false);
  };
  const newPasscode = async () => {
    const oldP = (window.prompt("Current passcode") || "").trim(); if (!oldP) return;
    const newP = (window.prompt("New passcode (at least 8 characters)") || "").trim(); if (!newP) return;
    if ((window.prompt("Type the new passcode again") || "").trim() !== newP) { window.alert("Those didn't match. Nothing changed."); return; }
    try { await changePasscode(oldP, newP); rememberPasscode(newP); flash("Passcode changed."); }
    catch (e) { window.alert("Not changed: " + ((e as Error).message || "couldn't reach the server.")); }
  };
  const resetAll = () => {
    if (!window.confirm("Switch to what's on the website now? Your drawing is backed up in this browser, and you can bring it back with \"Restore my drawing\".")) return;
    backup(plan); setBackups(readBackups());
    history.current.push(plan); setPlan(clone(site)); setSel(null); setSiteChanged(false);
  };
  const snapAll = () => {
    const { plan: next, moved } = snapPlanToGrid(plan);
    if (!moved) { flash("Everything is already on the grid."); return; }
    backup(plan); setBackups(readBackups());
    history.current.push(plan); setPlan(next); setVtx(null);
    flash(`Snapped ${moved} corner${moved === 1 ? "" : "s"} and piece${moved === 1 ? "" : "s"} to the grid. Undo puts them back.`);
  };
  const restore = (b: { at: string; plan: FloorPlan }) => {
    backup(plan); history.current.push(plan); setPlan(clone(b.plan)); setSel(null); setSelItem(null); setBackups(readBackups());
    flash("Restored your drawing from " + new Date(b.at).toLocaleString());
  };

  if (preview) {
    return (
      <div>
        <div className="row" style={{ marginBottom: 16 }}>
          <button className="btn btn-dark btn-sm" onClick={() => setPreview(false)}>Back to editing</button>
          <span className="small" style={{ color: "var(--ink-2)" }}>This is what visitors will see (hidden levels and rooms left out).</span>
        </div>
        <FloorMap plan={publicPlan(plan)} />
      </div>
    );
  }

  return (
    <div className="fp-editor">
      {siteChanged && (
        <div className="panel" style={{ marginBottom: 16, borderColor: "var(--warn)" }}>
          <p style={{ margin: "0 0 10px" }}><strong>You&apos;re on your drawing.</strong> The website&apos;s floor plan was updated after you started it, but nothing of yours was replaced. Save &amp; publish will replace the website version with yours, so check the other changes first (Preview public map, or Use website version to start from theirs).</p>
          <button className="btn btn-line btn-sm" onClick={() => setSiteChanged(false)}>Got it</button>
        </div>
      )}
      <div className="fp-toolbar panel">
        <div className="row">
          <button className="btn btn-dark btn-sm" onClick={addRoom}>+ Add room</button>
          <button className="btn btn-line btn-sm" onClick={undo} title="Ctrl+Z">Undo</button>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={snapOn} onChange={(e) => setSnapOn(e.target.checked)} /> Snap to walls &amp; grid</label>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={gridOn} onChange={(e) => setGridOn(e.target.checked)} /> Show grid</label>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={outlineMode} onChange={(e) => { setOutlineMode(e.target.checked); setSel(null); setVtx(null); }} /> Edit building outline</label>
          <button className="btn btn-line btn-sm" onClick={snapAll} title="Every level: corners, walls and furniture onto the half-foot grid">Snap all to grid</button>
          <button className="btn btn-line btn-sm" onClick={() => setPreview(true)}>Preview public map</button>
        </div>
        <div className="row">
          <button className="btn btn-brass btn-sm" onClick={publish} disabled={publishing || !isDirty}>{publishing ? "Publishing…" : "Save & publish"}</button>
          <button className="btn btn-line btn-sm" onClick={download}>Download file</button>
          <button className="btn btn-line btn-sm" onClick={copy}>Copy</button>
          <label className="btn btn-line btn-sm" style={{ cursor: "pointer" }}>Load file<input type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ""; }} /></label>
          <button className="btn btn-line btn-sm" onClick={resetAll} disabled={!isDirty}>Use website version</button>
          <button className="btn btn-line btn-sm" onClick={newPasscode}>Change passcode</button>
          {backups.length > 0 && (
            <select className="btn btn-line btn-sm" value="" onChange={(e) => { const b = backups[Number(e.target.value)]; if (b) restore(b); }} aria-label="Restore my drawing">
              <option value="">Restore my drawing…</option>
              {backups.map((b, i) => <option key={b.at} value={i}>{new Date(b.at).toLocaleString()}</option>)}
            </select>
          )}
        </div>
        <p className="small" style={{ margin: 0, color: "var(--ink-2)" }}>
          {isDirty ? "Draft saved in this browser. Not on the website yet: press Save & publish." : "Matches the website."}
          {unconfirmed > 0 && <> · <span style={{ color: "var(--warn)" }}>● {unconfirmed} rooms not confirmed yet</span></>}
          {msg && <> · <strong>{msg}</strong></>}
        </p>
      </div>

      <div className="tabs" role="tablist" aria-label="Levels">
        {plan.levels.map((l) => (
          <button key={l.id} role="tab" aria-selected={l.id === level.id} onClick={() => { setLevelId(l.id); setSel(null); setVtx(null); }}>{l.name}{!l.public && " (hidden)"}</button>
        ))}
      </div>

      <div className="fp-layout">
        <div className="fp-canvas panel">
          <PlanSvg
            level={level}
            width={plan.width}
            depth={plan.depth}
            selected={outlineMode ? null : sel}
            onSelect={outlineMode ? undefined : (id) => { setSel(id); setVtx(null); setSelItem(null); }}
            selectedItem={selItem}
            onItemPointerDown={outlineMode ? undefined : (e, it) => { setSelItem(it.id); setSel(null); setVtx(null); startDrag({ kind: "item", itemId: it.id, start: toFeet(e), orig: [it.x, it.y] }, e); }}
            showFlags
            grid={gridOn}
            svgRef={svgRef}
            onRoomPointerDown={(e, r) => { if (!outlineMode) startDrag({ kind: "move", roomId: r.id, start: toFeet(e), orig: clone(r.points) }, e); }}
          >
            {pts && pts.map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={vtx === i ? 1.2 : 0.9}
                className={"fp-handle" + (vtx === i ? " is-active" : "")}
                onPointerDown={(e) => { e.stopPropagation(); setVtx(i); startDrag({ kind: "vertex", roomId: outlineMode ? null : sel, index: i }, e); }}
              />
            ))}
          </PlanSvg>
          <DragSurface svgRef={svgRef} onMove={onMove} onEnd={endDrag} />
          <p className="small" style={{ color: "var(--ink-2)", margin: "10px 0 0" }}>
            Drag a room to move it. Drag a corner dot to reshape. Drag furniture to place it; press R to turn it, Delete to remove it. With snapping on, corners and furniture lock onto nearby walls, otherwise onto the half-foot grid (grid lines every foot, darker every 5 ft). The orange dot marks rooms not confirmed yet.
          </p>
        </div>

        <aside className="fp-side">
          <div className="card" style={{ display: "grid", gap: 10, marginBottom: 14 }}>
            <strong>Add furniture{room ? ` to ${room.name}` : ""}</strong>
            <div className="row" style={{ gap: 8 }}>
              {ITEM_TYPES.map((t) => <button key={t} className="btn btn-line btn-sm" onClick={() => addItem(t)}>+ {ITEM_SPECS[t].label}</button>)}
            </div>
            <p className="small" style={{ margin: 0, color: "var(--ink-2)" }}>Click a room first to drop it in that room. Beds count toward the room&apos;s &ldquo;sleeps&rdquo; automatically.</p>
          </div>

          {item && (
            <div className="card" style={{ display: "grid", gap: 12, marginBottom: 14 }}>
              <strong>{ITEM_SPECS[item.type].label}</strong>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-line btn-sm" onClick={rotateItem}>Turn 90° (R)</button>
                <button className="btn btn-line btn-sm" onClick={duplicateItem}>Duplicate</button>
                <button className="btn btn-line btn-sm" style={{ borderColor: "var(--rose)", color: "var(--rose)" }} onClick={deleteItem}>Remove</button>
              </div>
              {RESIZABLE.includes(item.type) && (
                <>
                  <label className="field"><span>Label</span><input value={item.label ?? ""} placeholder={item.type === "kitchen" ? "Kitchen" : "Table area"} onChange={(e) => editItem((i) => { i.label = e.target.value; })} /></label>
                  <div className="row" style={{ gap: 8 }}>
                    <label className="field" style={{ width: 90 }}><span>Length (ft)</span><input type="number" step={0.5} min={1} value={item.w ?? ITEM_SPECS[item.type].w} onChange={(e) => editItem((i) => { i.w = Math.max(1, Number(e.target.value)); })} /></label>
                    <label className="field" style={{ width: 90 }}><span>Depth (ft)</span><input type="number" step={0.5} min={1} value={item.h ?? ITEM_SPECS[item.type].h} onChange={(e) => editItem((i) => { i.h = Math.max(1, Number(e.target.value)); })} /></label>
                    {item.type === "table-area" && <label className="field" style={{ width: 90 }}><span>Seats</span><input type="number" min={0} value={item.seats ?? ""} onChange={(e) => editItem((i) => { i.seats = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; })} /></label>}
                  </div>
                  {item.type === "kitchen" && <p className="small" style={{ margin: 0, color: "var(--ink-2)" }}>Standard counter is 8 ft × 2 ft. Add more pieces for an L-shape or an island.</p>}
                </>
              )}
            </div>
          )}

          <div className="card" style={{ display: "grid", gap: 12 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{level.name}</strong>
              <label className="row small" style={{ gap: 6 }}>
                <input type="checkbox" checked={level.public} onChange={(e) => commit((p) => { p.levels.find((l) => l.id === level.id)!.public = e.target.checked; })} /> Show on website
              </label>
            </div>
            <label className="field"><span>Level name</span><input value={level.name} onChange={(e) => commit((p) => { p.levels.find((l) => l.id === level.id)!.name = e.target.value; })} /></label>
          </div>

          {(outlineMode || pts) && (
            <div className="card" style={{ display: "grid", gap: 10, marginTop: 14 }}>
              <strong>{outlineMode ? "Building outline" : "Corners"}</strong>
              {vtx !== null && pts?.[vtx] && (
                <div className="row" style={{ gap: 8 }}>
                  <label className="field" style={{ width: 96 }}><span>Across (ft)</span><input type="number" step={0.5} value={pts[vtx][0]} onChange={(e) => setPts((p) => p.map((q, i) => (i === vtx ? [Number(e.target.value), q[1]] : q)))} /></label>
                  <label className="field" style={{ width: 96 }}><span>Back (ft)</span><input type="number" step={0.5} value={pts[vtx][1]} onChange={(e) => setPts((p) => p.map((q, i) => (i === vtx ? [q[0], Number(e.target.value)] : q)))} /></label>
                </div>
              )}
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-line btn-sm" onClick={addCorner}>+ Corner</button>
                <button className="btn btn-line btn-sm" onClick={removeCorner} disabled={vtx === null || (pts?.length ?? 0) <= 3}>Remove corner</button>
              </div>
              <p className="small" style={{ margin: 0, color: "var(--ink-2)" }}>Click a dot to type exact feet. &ldquo;+ Corner&rdquo; adds one after the selected dot, for L-shaped rooms.</p>
            </div>
          )}

          {room && !outlineMode && (
            <div className="card" style={{ display: "grid", gap: 12, marginTop: 14 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <strong>~{areaSqFt(room.points).toLocaleString()} sq ft</strong>
                <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={room.confirmed} onChange={(e) => editRoom((r) => { r.confirmed = e.target.checked; })} /> Confirmed</label>
              </div>
              {(() => { const t = roomTotals(level, room); return (t.sleeps || t.seats) ? (
                <p className="small" style={{ margin: 0, color: "var(--ink-2)" }}>
                  From furniture: {[bedSummary(t), t.sleeps ? `sleeps ${t.sleeps}` : "", t.seats ? `seats ${t.seats}` : ""].filter(Boolean).join(" · ")}. Leave Seats/Sleeps blank to use these.
                </p>) : null; })()}
              <label className="field"><span>Name</span><input value={room.name} onChange={(e) => editRoom((r) => { r.name = e.target.value; })} onBlur={() => { if (room.id.startsWith("new-room")) { const id = slug(room.name); const taken = plan.levels.some((l) => l.rooms.some((r) => r.id === id)); if (!taken) { editRoom((r) => { r.id = id; }); setSel(id); } } }} /></label>
              <label className="field"><span>Type</span>
                <select value={room.kind} onChange={(e) => editRoom((r) => { r.kind = e.target.value as RoomKind; })}>
                  {KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                </select>
              </label>
              <div className="row" style={{ gap: 8 }}>
                <label className="field" style={{ flex: 1 }}><span>Seats</span><input value={room.capacity ?? ""} placeholder="auto" onChange={(e) => editRoom((r) => { r.capacity = e.target.value; })} /></label>
                <label className="field" style={{ flex: 1 }}><span>Sleeps</span><input value={room.sleeps ?? ""} placeholder="auto" onChange={(e) => editRoom((r) => { r.sleeps = e.target.value; })} /></label>
              </div>
              <label className="field"><span>Notes (shown to visitors)</span><textarea value={room.notes} style={{ minHeight: 70 }} onChange={(e) => editRoom((r) => { r.notes = e.target.value; })} /></label>
              <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
                <span>Photos</span>
                <div className="fp-photo-pick">
                  {ROOM_PHOTOS.map((p) => (
                    <label key={p.src} className="row small" style={{ gap: 6 }}>
                      <input type="checkbox" checked={room.photos.includes(p.src)} onChange={(e) => editRoom((r) => { r.photos = e.target.checked ? [...r.photos, p.src] : r.photos.filter((x) => x !== p.src); })} />
                      {p.alt}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={room.public} onChange={(e) => editRoom((r) => { r.public = e.target.checked; })} /> Show on website</label>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-line btn-sm" onClick={duplicateRoom}>Duplicate</button>
                <button className="btn btn-line btn-sm" style={{ borderColor: "var(--rose)", color: "var(--rose)" }} onClick={deleteRoom}>Delete</button>
              </div>
            </div>
          )}

          {!room && !outlineMode && (
            <div className="card" style={{ marginTop: 14 }}>
              <p className="small" style={{ margin: 0 }}>Click a room to edit its name, size, photos, and notes.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Listens for pointer moves on the SVG itself so drags keep tracking outside the shape being dragged. */
function DragSurface({ svgRef, onMove, onEnd }: { svgRef: React.RefObject<SVGSVGElement | null>; onMove: (e: RPointerEvent<SVGSVGElement>) => void; onEnd: () => void }) {
  const move = useRef(onMove); move.current = onMove;
  const end = useRef(onEnd); end.current = onEnd;
  useEffect(() => {
    const svg = svgRef.current; if (!svg) return;
    const m = (e: PointerEvent) => move.current(e as unknown as RPointerEvent<SVGSVGElement>);
    const u = () => end.current();
    svg.addEventListener("pointermove", m);
    svg.addEventListener("pointerup", u);
    svg.addEventListener("pointercancel", u);
    return () => { svg.removeEventListener("pointermove", m); svg.removeEventListener("pointerup", u); svg.removeEventListener("pointercancel", u); };
  });
  return null;
}
