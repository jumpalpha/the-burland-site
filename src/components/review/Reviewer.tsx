"use client";
import { useCallback, useEffect, useState } from "react";
import { rpc } from "@/lib/floorplanLive";
import { SITE } from "@/lib/site";
import { ANSWER, PostCard, type Answer, type Audience } from "./PostCard";

type Post = { id: number; caption: string; audience: Audience; photos: string[]; networks: string; post_at: string | null; version: number; open: boolean; answer: Answer | null; comment: string | null };
type Data = { name: string; posts: Post[] };
const KEY = "burland-review-key";

export function Reviewer() {
  const [key, setKey] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async (k: string) => {
    try { setData(await rpc<Data>("review_get", { p_key: k })); setErr(""); }
    catch (e) { setErr((e as Error).message || "Couldn't load your posts. Try again."); }
  }, []);

  useEffect(() => {
    // The key comes in after the # so it never reaches a server log, then leaves the address bar.
    const take = () => {
      let k = new URLSearchParams(location.hash.slice(1)).get("k") || "";
      try { if (k) localStorage.setItem(KEY, k); else k = localStorage.getItem(KEY) || ""; } catch {}
      if (location.hash) history.replaceState(null, "", location.pathname);
      if (k) { setKey(k); setData(null); load(k); } else setErr("Open this page with the private link The Burland sent you.");
    };
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, [load]);

  if (err && !data) return <p className="notice" role="alert">{err} Questions? Call or text <a href={`tel:${SITE.phone}`}>{SITE.phone}</a>.</p>;
  if (!data) return <p className="muted">Loading…</p>;
  const todo = data.posts.filter((p) => p.open && !p.answer);
  const done = data.posts.filter((p) => !p.open || p.answer);
  return (
    <div style={{ display: "grid", gap: 24 }}>
      <p style={{ margin: 0 }}>Hi {data.name}. {todo.length ? <><strong>{todo.length} {todo.length === 1 ? "post needs" : "posts need"} your eye.</strong> Tell us what a real couple or family would think.</> : "You're all caught up. Thank you!"}</p>
      {todo.map((p) => <One key={`${p.id}-${p.version}`} p={p} k={key} reload={() => load(key)} />)}
      {done.length > 0 && <h2 style={{ fontSize: "1.4rem", margin: "12px 0 0" }}>Already answered</h2>}
      {done.map((p) => <One key={`${p.id}-${p.version}`} p={p} k={key} reload={() => load(key)} />)}
    </div>
  );
}

function One({ p, k, reload }: { p: Post; k: string; reload: () => Promise<void> }) {
  const [comment, setComment] = useState(p.comment || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState(!p.answer);

  const send = async (answer: Answer) => {
    if (answer === "change" && !comment.trim()) { setErr("Please say what you'd change."); return; }
    setBusy(true); setErr("");
    try { await rpc("review_answer", { p_key: k, p_post: p.id, p_version: p.version, p_answer: answer, p_comment: comment }); setEdit(false); await reload(); }
    catch (e) { setErr((e as Error).message || "That didn't save. Try again."); }
    setBusy(false);
  };

  return (
    <PostCard {...p} badge={p.answer ? <strong className="small">You: {ANSWER[p.answer]}</strong> : undefined}>
      {!p.open && <p className="small muted" style={{ margin: "14px 0 0" }}>The Burland has finished with this one.</p>}
      {p.open && !edit && (
        <div style={{ marginTop: 14 }}>
          {p.comment && <p className="small" style={{ margin: "0 0 10px", whiteSpace: "pre-wrap" }}><strong>Your note:</strong> {p.comment}</p>}
          <button type="button" className="btn btn-line btn-sm" onClick={() => setEdit(true)}>Change my answer</button>
        </div>
      )}
      {p.open && edit && (
        <div style={{ display: "grid", gap: 12, marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
          <label className="field"><span>Your comment (needed if you want a change)</span>
            <textarea value={comment} maxLength={2000} rows={3} onChange={(e) => { setComment(e.target.value); setErr(""); }} /></label>
          {err && <p className="notice err small" role="alert" style={{ margin: 0 }}>{err}</p>}
          <div className="row">
            <button type="button" className="btn btn-dark" disabled={busy} onClick={() => send("approve")}>Approve</button>
            <button type="button" className="btn btn-line" disabled={busy} onClick={() => send("change")}>Request a change</button>
            <button type="button" className="btn btn-line" style={{ borderColor: "var(--rose)", color: "var(--rose)", background: "transparent" }} disabled={busy} onClick={() => send("reject")}>Reject</button>
          </div>
        </div>
      )}
    </PostCard>
  );
}
