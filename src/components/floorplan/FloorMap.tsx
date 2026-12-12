"use client";
import { useState } from "react";
import { Picture } from "@/components/Picture";
import { PlanSvg } from "./PlanSvg";
import { areaSqFt, bedSummary, roomTotals, type FloorPlan } from "@/lib/floorplan";
import { RoomInventory } from "@/components/inventory/RoomInventory";
import type { Inventory } from "@/lib/inventory";

/** Public floor map: a tab per level, tap a room to see its card. */
export function FloorMap({ plan, inventory }: { plan: FloorPlan; inventory?: Inventory }) {
  const [levelId, setLevelId] = useState(plan.levels.find((l) => l.id === "main")?.id ?? plan.levels[0]?.id);
  const [sel, setSel] = useState<string | null>(null);
  const level = plan.levels.find((l) => l.id === levelId) ?? plan.levels[0];
  if (!level) return null;
  const room = level.rooms.find((r) => r.id === sel && r.kind !== "open") ?? null;
  const rooms = level.rooms.filter((r) => r.kind === "room" && !level.rooms.some((o) => o.id !== r.id && r.id.startsWith(o.id + "-")));
  // A suite's size includes its bedrooms and bath (rooms whose id starts with the suite's id).
  const unitArea = (id: string) => level.rooms.filter((r) => r.id === id || r.id.startsWith(id + "-")).reduce((n, r) => n + areaSqFt(r.points), 0);
  const levelBaths = level.rooms.filter((r) => r.kind === "bath").length;
  const totals = room ? roomTotals(level, room) : null;
  const sleeps = room?.sleeps || (totals?.sleeps ? String(totals.sleeps) : "");
  const seats = room?.capacity || (totals?.seats ? String(totals.seats) : "");
  const levelSleeps = level.rooms.reduce((n, r) => n + roomTotals(level, r).sleeps, 0);

  return (
    <div className="fp-wrap">
      <div className="tabs" role="tablist" aria-label="Levels">
        {plan.levels.map((l) => (
          <button key={l.id} role="tab" aria-selected={l.id === level.id} onClick={() => { setLevelId(l.id); setSel(null); }}>{l.name}</button>
        ))}
      </div>
      <div className="fp-layout">
        <div className="fp-canvas panel">
          <PlanSvg level={level} width={plan.width} depth={plan.depth} selected={sel} onSelect={setSel} />
        </div>
        <aside className="fp-side" aria-live="polite">
          {room ? (
            <div className="card fp-card">
              <div className="chip">{level.name}</div>
              <h3 style={{ marginTop: 10 }}>{room.name}</h3>
              <p className="small" style={{ color: "var(--ink-2)" }}>
                About {unitArea(room.id).toLocaleString()} sq ft
                {seats ? ` · Seats ${seats}` : ""}
                {sleeps ? ` · Sleeps ${sleeps}` : ""}
              </p>
              {totals && bedSummary(totals) && <p className="small" style={{ marginTop: -6 }}><strong>Beds:</strong> {bedSummary(totals)}</p>}
              {totals && totals.baths > 0 && room.kind !== "bath" && <p className="small" style={{ marginTop: -6 }}><strong>Private bath:</strong> {totals.baths > 1 ? `${totals.baths} bathrooms` : "yes"}</p>}
              {room.notes && <p>{room.notes}</p>}
              {room.photos.length > 0 && (
                <div className="fp-photos">
                  {room.photos.map((p) => <Picture key={p} src={p} sizes="(max-width: 900px) 50vw, 180px" />)}
                </div>
              )}
              {inventory && <RoomInventory key={room.id} inventory={inventory} roomId={room.id} />}
              <button className="btn btn-line btn-sm" style={{ marginTop: 14 }} onClick={() => setSel(null)}>Back to all rooms</button>
            </div>
          ) : (
            <div className="card">
              <h3>{level.name}</h3>
              <p className="small" style={{ color: "var(--ink-2)" }}>Tap a room on the map, or pick one here.{levelSleeps ? ` Sleeps ${levelSleeps}.` : ""}{levelBaths ? ` ${levelBaths} bathroom${levelBaths > 1 ? "s" : ""}.` : ""}</p>
              <ul className="fp-list">
                {rooms.map((r) => (
                  <li key={r.id}><button onClick={() => setSel(r.id)}>{r.name}<span>~{unitArea(r.id).toLocaleString()} sq ft</span></button></li>
                ))}
              </ul>
            </div>
          )}
          <p className="small" style={{ color: "var(--ink-2)", marginTop: 12 }}>Layout and sizes are approximate.</p>
        </aside>
      </div>
    </div>
  );
}
