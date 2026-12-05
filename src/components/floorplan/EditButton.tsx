"use client";
import { useState } from "react";
import { asset } from "@/lib/site";
import { OWNER_KEY, PASS_HASH, sha256 } from "./OwnerGate";

// Owner-only "Edit" on the public map: asks for the same passcode as /owner/floor-plan, then opens the editor.
export function EditButton() {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const go = () => { window.location.href = asset("/owner/floor-plan/"); };

  const start = () => {
    let ok = false;
    try { ok = localStorage.getItem(OWNER_KEY) === PASS_HASH; } catch {}
    if (ok) go(); else setOpen(true);
  };
  const check = async () => {
    if ((await sha256(pw.trim().toLowerCase())) === PASS_HASH) {
      try { localStorage.setItem(OWNER_KEY, PASS_HASH); } catch {}
      go();
    } else setErr("That passcode didn't match.");
  };

  if (!open) return <button type="button" className="btn btn-line btn-sm" onClick={start}>Edit</button>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); check(); }} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <input type="password" autoFocus placeholder="Owner passcode" aria-label="Owner passcode" value={pw}
        onChange={(e) => { setPw(e.target.value); setErr(""); }} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--line)" }} />
      <button type="submit" className="btn btn-brass btn-sm">Open editor</button>
      <button type="button" className="btn btn-line btn-sm" onClick={() => { setOpen(false); setPw(""); setErr(""); }}>Cancel</button>
      {err && <span className="small" role="alert" style={{ color: "#a33" }}>{err}</span>}
    </form>
  );
}
