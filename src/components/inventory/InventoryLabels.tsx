"use client";
import { useEffect, useState } from "react";
import { FLOOR_PLAN, type FloorPlan } from "@/lib/floorplan";
import { getLivePlan, savedPasscode } from "@/lib/floorplanLive";
import { INVENTORY, roomSpots, stockedRooms, type Inventory } from "@/lib/inventory";
import { getOwnerInventory } from "@/lib/inventoryLive";

/** Printable storage labels: one card per drawer, cupboard, or shelf, to tape inside it. */
export function InventoryLabels() {
  const [inv, setInv] = useState<Inventory>(INVENTORY);
  const [plan, setPlan] = useState<FloorPlan>(FLOOR_PLAN);
  const [room, setRoom] = useState("");
  const [cat, setCat] = useState("");

  useEffect(() => {
    try { setRoom(new URLSearchParams(window.location.search).get("room") || ""); } catch {}
    getLivePlan().then((p) => { if (p) setPlan(p); });
    getOwnerInventory(savedPasscode()).then((r) => { if (r) setInv(r.inventory); }).catch(() => {});
  }, []);

  const name = (id: string) => plan.levels.flatMap((l) => l.rooms).find((r) => r.id === id)?.name ?? id;
  const rooms = stockedRooms(inv);
  const shown = room ? [room] : rooms;

  return (
    <div>
      <div className="no-print inv-bar panel" style={{ marginBottom: 18 }}>
        <label className="field"><span>Room</span>
          <select value={room} onChange={(e) => setRoom(e.target.value)}>
            <option value="">All rooms with items</option>
            {rooms.map((id) => <option key={id} value={id}>{name(id)}</option>)}
          </select>
        </label>
        <label className="field"><span>Category</span>
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All</option>
            {inv.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-dark btn-sm" onClick={() => window.print()}>Print</button>
      </div>
      {shown.map((id) => {
        const spots = roomSpots(inv, id, cat || undefined);
        if (!spots.length) return null;
        return (
          <section key={id} className="inv-label-room">
            <h2 className="no-print" style={{ fontSize: "1.4rem" }}>{name(id)}</h2>
            <div className="inv-labels">
              {spots.map((s) => (
                <div key={s.spot} className="inv-label">
                  <div className="inv-label-top"><span>{name(id)}</span><span>The Burland</span></div>
                  <div className="inv-label-spot">{s.spot}</div>
                  {s.labels.length > 0 && <div className="inv-label-group">{s.labels.join(" · ")}</div>}
                  <ul>{s.items.map((i) => <li key={i.id}>{i.qty > 1 ? `${i.qty} ` : ""}{i.name}</li>)}</ul>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
