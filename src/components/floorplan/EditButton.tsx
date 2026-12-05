"use client";
import { useState } from "react";
import { asset } from "@/lib/site";
import { checkPasscode, rememberPasscode, savedPasscode } from "@/lib/floorplanLive";

// Owner-only "Edit" on the public map: checks the owner passcode on the server, then opens the editor.
export function EditButton() {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const go = () => { window.location.href = asset("/owner/floor-plan/"); };

  const start = () => { if (savedPasscode()) go(); else setOpen(true); };
  const check = async () => {
    setBusy(true); setErr("");
    try {
      if (await checkPasscode(pw.trim())) { rememberPasscode(pw.trim()); go(); return; }
      setErr("That passcode didn't match.");
    } catch (e) { setErr((e as Error).message || "Couldn't check the passcode."); }
    setBusy(false);
  };

  if (!open) return <button type="button" className="btn btn-line btn-sm" onClick={start}>Edit</button>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); check(); }} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <input type="password" autoFocus autoComplete="current-password" placeholder="Owner passcode" aria-label="Owner passcode" value={pw}
        onChange={(e) => { setPw(e.target.value); setErr(""); }} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--line)" }} />
      <button type="submit" className="btn btn-brass btn-sm" disabled={busy || !pw.trim()}>{busy ? "Checking…" : "Open editor"}</button>
      <button type="button" className="btn btn-line btn-sm" onClick={() => { setOpen(false); setPw(""); setErr(""); }}>Cancel</button>
      {err && <span className="small" style={{ color: "#a33" }}>{err}</span>}
    </form>
  );
}
