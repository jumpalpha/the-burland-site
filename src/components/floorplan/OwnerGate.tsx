"use client";
import { useEffect, useState, type ReactNode } from "react";
import { checkPasscode, rememberPasscode, savedPasscode } from "@/lib/floorplanLive";

// The passcode is checked on the server (Supabase). This browser keeps it so saves can go live.
export function OwnerGate({ children, title = "Floor plan editor" }: { children: ReactNode; title?: string }) {
  const [ok, setOk] = useState(false);
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const p = savedPasscode();
    if (!p) { setReady(true); return; }
    checkPasscode(p).then((good) => { if (good) setOk(true); else rememberPasscode(""); })
      .catch(() => {}).finally(() => setReady(true));
  }, []);

  const tryIt = async () => {
    setBusy(true); setErr("");
    try {
      if (await checkPasscode(pw.trim())) { rememberPasscode(pw.trim()); setOk(true); }
      else setErr("That passcode didn't match.");
    } catch (e) { setErr((e as Error).message || "Couldn't check the passcode. Try again."); }
    setBusy(false);
  };

  if (!ready) return null;
  if (ok) return <>{children}</>;
  return (
    <section style={{ paddingTop: 160, paddingBottom: 80 }}>
      <div className="container narrow" style={{ maxWidth: 520 }}>
        <div className="eyebrow">Owner</div>
        <h1 style={{ fontSize: "clamp(2rem,4vw,2.8rem)" }}>{title}</h1>
        <form className="panel" style={{ display: "grid", gap: 12 }} onSubmit={(e) => { e.preventDefault(); tryIt(); }}>
          <label className="field">
            <span>Passcode</span>
            <input className="input" type="password" autoComplete="current-password" autoFocus value={pw} onChange={(e) => { setPw(e.target.value); setErr(""); }} />
          </label>
          <button type="submit" className="btn btn-dark" disabled={!pw.trim() || busy}>{busy ? "Checking…" : "Open"}</button>
          {err && <p className="small" role="alert" style={{ margin: 0 }}>{err}</p>}
        </form>
      </div>
    </section>
  );
}
