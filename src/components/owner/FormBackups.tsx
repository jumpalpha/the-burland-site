"use client";
import { Fragment, useEffect, useState } from "react";
import { rpc, savedPasscode } from "@/lib/floorplanLive";

type Row = { id: number; created_at: string; form: string; reason: string; payload: Record<string, string>; handled: boolean };

const FORM: Record<string, string> = { inquiry: "Booking request / question", rental: "Rental details", guide: "Guide request" };
const WHY: Record<string, string> = {
  blocked: "Form script refused it (check the Apps Script deployment)",
  server: "Form script error",
  timeout: "Form script too slow",
  network: "Visitor's connection",
};

export function FormBackups() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [showDone, setShowDone] = useState(false);

  const load = () => rpc<Row[]>("form_backup_list", { p_passcode: savedPasscode() })
    .then(setRows).catch((e) => setErr((e as Error).message));
  useEffect(() => { load(); }, []);

  const mark = async (r: Row) => {
    try { await rpc("form_backup_mark", { p_passcode: savedPasscode(), p_id: r.id, p_handled: !r.handled }); load(); }
    catch (e) { setErr((e as Error).message); }
  };

  if (err) return <p className="notice err">{err}</p>;
  if (!rows) return <p className="muted">Loading…</p>;
  const list = rows.filter((r) => showDone || !r.handled);
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <label className="small"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show handled ones too</label>
      {!list.length && <p className="notice ok">Nothing waiting. Every form reached the inbox.</p>}
      {list.map((r) => {
        const p = r.payload;
        return (
          <div key={r.id} className="card" style={{ opacity: r.handled ? 0.6 : 1 }}>
            <div className="small muted">{new Date(r.created_at).toLocaleString()} · {FORM[r.form] || r.form} · {WHY[r.reason] || r.reason}</div>
            <h2 style={{ fontSize: "1.2rem", margin: "6px 0" }}>{p.name || p.email || "No name"}</h2>
            <p className="small" style={{ margin: "0 0 8px" }}>
              {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}{p.phone && <> · <a href={`tel:${p.phone}`}>{p.phone}</a></>}
            </p>
            <details>
              <summary className="small">All details</summary>
              <dl className="small" style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "4px 12px" }}>
                {Object.entries(p).map(([k, v]) => <Fragment key={k}><dt className="muted">{k.replace(/_/g, " ")}</dt><dd style={{ margin: 0, whiteSpace: "pre-wrap" }}>{String(v)}</dd></Fragment>)}
              </dl>
            </details>
            <button type="button" className="btn btn-line btn-sm" style={{ marginTop: 10 }} onClick={() => mark(r)}>{r.handled ? "Mark not handled" : "Mark handled"}</button>
          </div>
        );
      })}
    </div>
  );
}
