"use client";
import { useMemo, useState } from "react";
import { roomCategories, roomSpots, type Inventory } from "@/lib/inventory";

/** "Where to find it" for one room on the public floor plan: search, then storage spots in order. */
export function RoomInventory({ inventory, roomId }: { inventory: Inventory; roomId: string }) {
  const cats = roomCategories(inventory, roomId);
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const active = cats.find((c) => c.id === cat)?.id ?? cats[0]?.id;
  const spots = useMemo(() => roomSpots(inventory, roomId, active), [inventory, roomId, active]);
  if (!cats.length) return null;

  const term = q.trim().toLowerCase();
  const hits = term
    ? spots.flatMap((s) => s.items.filter((i) => `${i.name} ${i.group ?? ""} ${i.notes ?? ""}`.toLowerCase().includes(term)).map((i) => ({ ...i, spot: s.spot })))
    : [];

  return (
    <div className="inv" aria-label="Where to find it">
      <h4 style={{ margin: "18px 0 8px" }}>Where to find it</h4>
      {cats.length > 1 && (
        <div className="inv-cats" role="tablist" aria-label="Item types">
          {cats.map((c) => (
            <button key={c.id} role="tab" aria-selected={c.id === active} onClick={() => { setCat(c.id); setQ(""); }}>{c.name}</button>
          ))}
        </div>
      )}
      <input className="inv-search" type="search" placeholder="Looking for something? (e.g. can opener)" aria-label="Search this room's items" value={q} onChange={(e) => setQ(e.target.value)} />
      {term ? (
        hits.length ? (
          <ul className="inv-hits">
            {hits.map((i) => <li key={i.id}><span>{i.name}{i.qty > 1 ? ` (${i.qty})` : ""}</span><strong>{i.spot}</strong></li>)}
          </ul>
        ) : <p className="small" style={{ color: "var(--ink-2)" }}>Not on this room&apos;s list. Ask us and we&apos;ll point you to it.</p>
      ) : (
        <div className="inv-spots">
          {spots.map((s) => (
            <details key={s.spot}>
              <summary><strong>{s.spot}</strong><span>{s.labels.join(" · ") || `${s.items.length} item${s.items.length > 1 ? "s" : ""}`}</span></summary>
              <ul>
                {s.items.map((i) => (
                  <li key={i.id}>{i.qty > 1 ? <b>{i.qty}</b> : null} {i.name}{i.notes ? <em> — {i.notes}</em> : null}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
