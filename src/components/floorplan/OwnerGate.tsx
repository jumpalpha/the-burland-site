"use client";
import { useEffect, useState, type ReactNode } from "react";

// SHA-256 of the lowercase owner passcode, so the word isn't in the page source.
// This keeps casual visitors out; it is not real security, so nothing private belongs behind it.
export const PASS_HASH = "739cdfb47e6281a24e07a14285de27617d32947e9f11f55861469e3c969709ea";
export const OWNER_KEY = "burland-owner-fp-ok";

export async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function OwnerGate({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState(false);
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    try { setOk(localStorage.getItem(OWNER_KEY) === PASS_HASH); } catch {}
    setReady(true);
  }, []);

  const tryIt = async () => {
    if ((await sha256(pw.trim().toLowerCase())) === PASS_HASH) {
      try { localStorage.setItem(OWNER_KEY, PASS_HASH); } catch {}
      setOk(true);
    } else setErr("That passcode didn't match.");
  };

  if (!ready) return null;
  if (ok) return <>{children}</>;
  return (
    <section style={{ paddingTop: 160, paddingBottom: 80 }}>
      <div className="container narrow" style={{ maxWidth: 520 }}>
        <div className="eyebrow">Owner</div>
        <h1 style={{ fontSize: "clamp(2rem,4vw,2.8rem)" }}>Floor plan editor</h1>
        <form className="panel" style={{ display: "grid", gap: 12 }} onSubmit={(e) => { e.preventDefault(); tryIt(); }}>
          <label className="field">
            <span>Passcode</span>
            <input className="input" type="password" autoComplete="off" autoFocus value={pw} onChange={(e) => { setPw(e.target.value); setErr(""); }} />
          </label>
          <button type="submit" className="btn btn-dark" disabled={!pw.trim()}>Open editor</button>
          {err && <p className="small" role="alert" style={{ margin: 0 }}>{err}</p>}
        </form>
      </div>
    </section>
  );
}
