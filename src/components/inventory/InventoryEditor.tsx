"use client";
import { useEffect, useMemo, useState } from "react";
import { FLOOR_PLAN, type FloorPlan } from "@/lib/floorplan";
import { getLivePlan, savedPasscode } from "@/lib/floorplanLive";
import { INVENTORY, compareSpots, newItemId, roomSpots, slug, validateInventory, type InvItem, type Inventory } from "@/lib/inventory";
import { getOwnerInventory, saveInventory } from "@/lib/inventoryLive";
import { asset } from "@/lib/site";

const DRAFT_KEY = "burland-inventory-draft";

type RoomRef = { id: string; name: string; level: string };

/** Owner editor: pick a room, then add, move, and change its items. Save & publish puts it live. */
export function InventoryEditor() {
  const [inv, setInv] = useState<Inventory | null>(null);
  const [plan, setPlan] = useState<FloorPlan>(FLOOR_PLAN);
  const [roomId, setRoomId] = useState("suite-rear");
  const [cat, setCat] = useState("kitchen");
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadErr, setLoadErr] = useState("");

  // Load: a draft in this browser wins (unsaved work), then the live copy, then the built-in starting list.
  useEffect(() => {
    getLivePlan().then((p) => { if (p) setPlan(p); });
    let draft: Inventory | null = null;
    try { const d = localStorage.getItem(DRAFT_KEY); if (d) { const v = JSON.parse(d); if (!validateInventory(v).length) draft = v; } } catch {}
    getOwnerInventory(savedPasscode())
      .then((live) => {
        if (draft) { setInv(draft); setDirty(true); setMsg("Loaded your unsaved changes from this browser."); }
        else setInv(live?.inventory ?? INVENTORY);
        if (!live) setMsg((m) => m || "Nothing saved online yet. This is the starting list from the kitchen sheet.");
      })
      .catch((e) => { setInv(draft ?? INVENTORY); setLoadErr((e as Error).message || "Couldn't load the live inventory."); });
  }, []);

  const update = (next: Inventory) => {
    setInv(next); setDirty(true); setMsg("");
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(next)); } catch {}
  };

  const rooms: RoomRef[] = useMemo(() => plan.levels.flatMap((l) => l.rooms.filter((r) => r.kind !== "open" && r.kind !== "stairs").map((r) => ({ id: r.id, name: r.name, level: l.name }))), [plan]);
  const roomName = (id: string) => rooms.find((r) => r.id === id)?.name ?? id;
  if (!inv) return <p>Loading…</p>;

  const counts = new Map<string, number>();
  inv.items.forEach((i) => counts.set(i.room, (counts.get(i.room) ?? 0) + 1));
  const orphan = [...counts.keys()].filter((id) => !rooms.some((r) => r.id === id));
  const roomItems = inv.items.filter((i) => i.room === roomId && i.category === cat);
  const spots = roomSpots({ ...inv, items: roomItems }, roomId);
  const allSpots = [...new Set(inv.items.map((i) => i.spot))].sort(compareSpots);
  const planned = roomItems.length > 0 && roomItems.every((i) => i.planned);

  const setItem = (id: string, patch: Partial<InvItem>) => update({ ...inv, items: inv.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  const removeItem = (id: string) => update({ ...inv, items: inv.items.filter((i) => i.id !== id) });
  const addItem = (spot: string, group?: string) => {
    const it: InvItem = { id: newItemId(inv, roomId), room: roomId, category: cat, spot: spot || "Drawer 1", group, name: "New item", qty: 1, public: true, planned };
    // Keep it next to the other items in that spot.
    const lastIdx = inv.items.map((i) => i.room === roomId && i.spot === it.spot).lastIndexOf(true);
    const items = [...inv.items];
    items.splice(lastIdx < 0 ? items.length : lastIdx + 1, 0, it);
    update({ ...inv, items });
  };
  const renameSpot = (from: string) => {
    const to = prompt(`Rename "${from}" in ${roomName(roomId)} to:`, from)?.trim();
    if (!to || to === from) return;
    update({ ...inv, items: inv.items.map((i) => (i.room === roomId && i.category === cat && i.spot === from ? { ...i, spot: to } : i)) });
  };
  const setPlanned = (v: boolean) => update({ ...inv, items: inv.items.map((i) => (i.room === roomId ? { ...i, planned: v } : i)) });
  const copyFrom = (src: string) => {
    if (!src) return;
    const from = inv.items.filter((i) => i.room === src && i.category === cat);
    if (!from.length) return;
    if (roomItems.length && !confirm(`Replace ${roomItems.length} ${cat} items in ${roomName(roomId)} with a copy of ${roomName(src)}'s?`)) return;
    const kept = inv.items.filter((i) => !(i.room === roomId && i.category === cat));
    const base = { ...inv, items: kept };
    const copies = from.map((i, n) => ({ ...i, id: `${roomId}-${slug(cat)}-${Date.now().toString(36)}-${n}`, room: roomId, planned }));
    update({ ...base, items: [...kept, ...copies] });
  };
  const addCategory = () => {
    const name = prompt("New category name (e.g. Linens, Bathroom, Games, Cleaning):")?.trim();
    if (!name) return;
    const id = slug(name);
    if (inv.categories.some((c) => c.id === id)) { setCat(id); return; }
    update({ ...inv, categories: [...inv.categories, { id, name }] });
    setCat(id);
  };

  const publish = async () => {
    const errs = validateInventory(inv);
    if (errs.length) { setMsg(errs.slice(0, 3).join(" ")); return; }
    setBusy(true); setMsg("");
    try {
      await saveInventory(savedPasscode(), { ...inv, updated: new Date().toISOString().slice(0, 10) });
      try { localStorage.removeItem(DRAFT_KEY); } catch {}
      setDirty(false); setMsg("Saved. It's live on the floor plan now.");
    } catch (e) { setMsg((e as Error).message || "Couldn't save. Your changes are still kept in this browser."); }
    setBusy(false);
  };

  const levels = [...new Set(rooms.map((r) => r.level))];

  return (
    <div className="inv-editor">
      {loadErr && <p className="small" role="alert">{loadErr} Showing {inv === INVENTORY ? "the starting list" : "your saved draft"}.</p>}
      <div className="inv-bar panel">
        <label className="field"><span>Room</span>
          <select value={roomId} onChange={(e) => setRoomId(e.target.value)}>
            {levels.map((lv) => (
              <optgroup key={lv} label={lv}>
                {rooms.filter((r) => r.level === lv).map((r) => <option key={r.id} value={r.id}>{r.name}{counts.get(r.id) ? ` (${counts.get(r.id)})` : ""}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="field"><span>Category</span>
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            {inv.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-line btn-sm" onClick={addCategory}>+ Category</button>
        <label className="field"><span>Copy {cat} list from</span>
          <select value="" onChange={(e) => copyFrom(e.target.value)}>
            <option value="">Pick a room…</option>
            {[...counts.keys()].filter((id) => id !== roomId && inv.items.some((i) => i.room === id && i.category === cat)).map((id) => <option key={id} value={id}>{roomName(id)}</option>)}
          </select>
        </label>
        <label className="inv-check"><input type="checkbox" checked={planned} disabled={!roomItems.length} onChange={(e) => setPlanned(e.target.checked)} /> Not open yet (hide from guests)</label>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <a className="btn btn-line btn-sm" href={asset(`/owner/inventory/labels/?room=${encodeURIComponent(roomId)}`)} target="_blank" rel="noopener noreferrer">Print labels</a>
          <button type="button" className="btn btn-dark btn-sm" disabled={busy || !dirty} onClick={publish}>{busy ? "Saving…" : dirty ? "Save & publish" : "Saved"}</button>
        </div>
      </div>
      {msg && <p className="small" role="status">{msg}</p>}
      {orphan.length > 0 && <p className="small" role="alert">Items are linked to rooms no longer on the floor plan: {orphan.join(", ")}. Pick them from the room list to move or delete them.</p>}

      <h2 style={{ fontSize: "1.5rem", marginTop: 18 }}>{roomName(roomId)} <span className="small" style={{ color: "var(--ink-2)" }}>· {roomItems.length} {inv.categories.find((c) => c.id === cat)?.name.toLowerCase()} items{planned ? " · not open yet" : ""}</span></h2>
      {!roomItems.length && <p>No {cat} items in this room yet. Add one below, or copy another room&apos;s list.</p>}

      <datalist id="inv-spots">{allSpots.map((s) => <option key={s} value={s} />)}</datalist>
      {spots.map((s) => (
        <div key={s.spot} className="inv-spot panel">
          <div className="inv-spot-head">
            <strong>{s.spot}</strong>
            <button type="button" className="btn btn-line btn-sm" onClick={() => renameSpot(s.spot)}>Rename spot</button>
            <button type="button" className="btn btn-line btn-sm" onClick={() => addItem(s.spot, s.labels[0])}>+ Item here</button>
          </div>
          <table className="inv-table">
            <thead><tr><th>Item</th><th>Qty</th><th>Spot</th><th>Label</th><th>Guest note</th><th>Owner note</th><th title="Guests can see it">Public</th><th /></tr></thead>
            <tbody>
              {s.items.map((i) => (
                <tr key={i.id}>
                  <td><input value={i.name} aria-label="Item name" onChange={(e) => setItem(i.id, { name: e.target.value })} /></td>
                  <td><input type="number" min={0} value={i.qty} aria-label="Quantity" style={{ width: 64 }} onChange={(e) => setItem(i.id, { qty: Math.max(0, Number(e.target.value) || 0) })} /></td>
                  <td><input list="inv-spots" value={i.spot} aria-label="Storage spot" onChange={(e) => setItem(i.id, { spot: e.target.value })} /></td>
                  <td><input value={i.group ?? ""} aria-label="Label" onChange={(e) => setItem(i.id, { group: e.target.value || undefined })} /></td>
                  <td><input value={i.notes ?? ""} aria-label="Guest note" onChange={(e) => setItem(i.id, { notes: e.target.value || undefined })} /></td>
                  <td><input value={i.ownerNotes ?? ""} aria-label="Owner note" onChange={(e) => setItem(i.id, { ownerNotes: e.target.value || undefined })} /></td>
                  <td style={{ textAlign: "center" }}><input type="checkbox" checked={i.public} aria-label="Guests can see it" onChange={(e) => setItem(i.id, { public: e.target.checked })} /></td>
                  <td><button type="button" className="x-btn" aria-label={`Delete ${i.name}`} onClick={() => removeItem(i.id)}>&times;</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <button type="button" className="btn btn-dark btn-sm" style={{ marginTop: 12 }} onClick={() => {
        const spot = prompt("Storage spot for the new item (e.g. Drawer 9, Cupboard 7, Closet 1 - Shelf 4):", "")?.trim();
        if (spot) addItem(spot);
      }}>+ Item in a new spot</button>
    </div>
  );
}
