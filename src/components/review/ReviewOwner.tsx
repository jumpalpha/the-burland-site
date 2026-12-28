"use client";
import { useCallback, useEffect, useState } from "react";
import { rpc, savedPasscode } from "@/lib/floorplanLive";
import { fromMountainInput, toMountainInput } from "@/lib/mountainTime";
import { ANSWER, PostCard, type Answer, type Audience } from "./PostCard";

type Person = { id: number; name: string; role: string; sees: Audience | "both"; active: boolean; last_seen: string | null };
type Ans = { person_id: number; version: number; answer: Answer; comment: string; at: string };
type Post = { id: number; caption: string; audience: Audience; photos: string[]; networks: string; post_at: string | null; planner_url: string; version: number; decision: "waiting" | "approved" | "held"; people: number[]; answers: Ans[] };
type Data = { people: Person[]; posts: Post[] };
const SEES = { brides: "Bride posts", families: "Family posts", both: "All posts" };
const DECISION = { waiting: "Waiting on you", approved: "Approved by you", held: "Held" };
const own = <T,>(fn: string, args: Record<string, unknown> = {}) => rpc<T>(fn, { p_passcode: savedPasscode(), ...args });

export function ReviewOwner() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<number | "new" | null>(null);
  const [link, setLink] = useState<{ name: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => { try { setData(await own<Data>("review_owner_list")); } catch (e) { setErr((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load]);
  const run = async (f: () => Promise<unknown>) => { setErr(""); try { await f(); await load(); return true; } catch (e) { setErr((e as Error).message || "That didn't save."); return false; } };
  const show = (name: string, k: string) => { setCopied(false); setLink({ name, url: `${location.origin}${location.pathname.replace(/owner\/post-review\/?$/, "review/")}#k=${k}` }); };

  if (!data) return err ? <p className="notice err" role="alert">{err}</p> : <p className="muted">Loading…</p>;
  const who = (id: number) => data.people.find((x) => x.id === id);
  const posts = [...data.posts].sort((a, b) => Number(a.decision !== "waiting") - Number(b.decision !== "waiting"));

  return (
    <div style={{ display: "grid", gap: 28 }}>
      {err && <p className="notice err" role="alert" style={{ margin: 0 }}>{err}</p>}

      <section style={{ padding: 0 }}>
        <h2 style={{ fontSize: "1.5rem" }}>Reviewers</h2>
        {link && (
          <div className="notice ok" style={{ marginBottom: 14 }}>
            <strong>Private link for {link.name}.</strong> Copy it now, it won&apos;t be shown again. Anyone who has it can answer as {link.name}.
            <input className="input" readOnly value={link.url} aria-label="Private link" onFocus={(e) => e.target.select()} style={{ width: "100%", margin: "10px 0" }} />
            <button type="button" className="btn btn-dark btn-sm" onClick={() => navigator.clipboard.writeText(link.url).then(() => setCopied(true), () => setErr("Couldn't copy. Select the link and copy it by hand."))}>{copied ? "Copied" : "Copy link"}</button>
          </div>
        )}
        <div style={{ display: "grid", gap: 10 }}>
          {!data.people.length && <p className="muted" style={{ margin: 0 }}>No one yet. Two or three people is plenty.</p>}
          {data.people.map((r) => (
            <div key={r.id} className="card row" style={{ padding: "14px 18px", justifyContent: "space-between", opacity: r.active ? 1 : 0.65 }}>
              <div><strong>{r.name}</strong>{r.role && ` · ${r.role}`}<div className="small muted">{SEES[r.sees]} · {!r.active ? "Link turned off" : r.last_seen ? `Last opened ${new Date(r.last_seen).toLocaleDateString()}` : "Hasn't opened the link yet"}</div></div>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn btn-line btn-sm" onClick={() => { if (window.confirm(`Make a new link for ${r.name}? The old one stops working.`)) run(async () => show(r.name, await own<string>("review_person_relink", { p_id: r.id }))); }}>New link</button>
                {r.active && <button type="button" className="btn btn-line btn-sm" onClick={() => run(() => own("review_person_active", { p_id: r.id, p_active: false }))}>Turn off</button>}
              </div>
            </div>
          ))}
        </div>
        <AddPerson add={(n, ro, s) => run(async () => show(n, await own<string>("review_person_add", { p_name: n, p_role: ro, p_sees: s })))} />
      </section>

      <section style={{ padding: 0 }}>
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
          <h2 style={{ fontSize: "1.5rem", margin: 0 }}>Posts</h2>
          <button type="button" className="btn btn-dark btn-sm" onClick={() => setEdit("new")}>Add a post</button>
        </div>
        <p className="notice small">Approving here records your yes. It doesn&apos;t publish anything: the post still has to be scheduled in Metricool.</p>
        <div style={{ display: "grid", gap: 22, marginTop: 18 }}>
          {edit === "new" && <Editor people={data.people} close={() => setEdit(null)} save={(p, ids) => run(() => own("review_post_save", { p_id: null, p_post: p, p_people: ids }))} />}
          {!posts.length && edit !== "new" && <p className="muted">No posts yet.</p>}
          {posts.map((p) => edit === p.id
            ? <Editor key={p.id} post={p} people={data.people} close={() => setEdit(null)} save={(b, ids) => run(() => own("review_post_save", { p_id: p.id, p_post: b, p_people: ids }))} />
            : (
              <PostCard key={p.id} {...p} badge={<strong className="small">{DECISION[p.decision]}</strong>}>
                <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--line)", display: "grid", gap: 8 }}>
                  {!p.people.length && <div className="small muted">No reviewers on this post.</div>}
                  {p.people.map((id) => {
                    const now = p.answers.find((a) => a.person_id === id && a.version === p.version);
                    const old = !now && p.answers.some((a) => a.person_id === id);
                    return (
                      <div key={id} className="small"><strong>{who(id)?.name}:</strong> {now ? ANSWER[now.answer] : old ? "Needs to look again (post changed)" : "No answer yet"}
                        {now?.comment && <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>&ldquo;{now.comment}&rdquo;</div>}</div>
                    );
                  })}
                  <div className="row" style={{ gap: 8, marginTop: 8 }}>
                    {p.decision !== "approved" && <button type="button" className="btn btn-dark btn-sm" onClick={() => run(() => own("review_post_decide", { p_id: p.id, p_version: p.version, p_decision: "approved" }))}>Give final yes</button>}
                    {p.decision !== "held" && <button type="button" className="btn btn-line btn-sm" onClick={() => run(() => own("review_post_decide", { p_id: p.id, p_version: p.version, p_decision: "held" }))}>Hold</button>}
                    {p.decision !== "waiting" && <button type="button" className="btn btn-line btn-sm" onClick={() => run(() => own("review_post_decide", { p_id: p.id, p_version: p.version, p_decision: "waiting" }))}>Reopen</button>}
                    <button type="button" className="btn btn-line btn-sm" onClick={() => setEdit(p.id)}>Edit</button>
                    {p.planner_url && <a className="small" href={p.planner_url} target="_blank" rel="noopener noreferrer">Open in Metricool</a>}
                  </div>
                </div>
              </PostCard>
            ))}
        </div>
      </section>
    </div>
  );
}

function AddPerson({ add }: { add: (name: string, role: string, sees: string) => Promise<boolean> }) {
  const [f, setF] = useState({ name: "", role: "", sees: "both" });
  return (
    <form className="panel" style={{ display: "grid", gap: 12, marginTop: 14 }} onSubmit={async (e) => { e.preventDefault(); if (await add(f.name.trim(), f.role.trim(), f.sees)) setF({ name: "", role: "", sees: "both" }); }}>
      <div className="grid g3" style={{ gap: 12 }}>
        <label className="field"><span>Name</span><input value={f.name} maxLength={100} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="field"><span>What they do</span><input value={f.role} maxLength={100} placeholder="Wedding planner" onChange={(e) => setF({ ...f, role: e.target.value })} /></label>
        <label className="field"><span>Which posts</span><select value={f.sees} onChange={(e) => setF({ ...f, sees: e.target.value })}>{Object.entries(SEES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <div><button className="btn btn-dark btn-sm" disabled={!f.name.trim()}>Add reviewer and make link</button></div>
    </form>
  );
}

function Editor({ post, people, save, close }: { post?: Post; people: Person[]; save: (p: Record<string, unknown>, ids: number[]) => Promise<boolean>; close: () => void }) {
  const fits = (a: Audience) => people.filter((x) => x.active && (x.sees === "both" || x.sees === a)).map((x) => x.id);
  const [f, setF] = useState({ caption: post?.caption || "", audience: post?.audience || ("brides" as Audience), photos: (post?.photos || []).join("\n"), networks: post?.networks || "Facebook and Instagram", at: toMountainInput(post?.post_at), url: post?.planner_url || "" });
  const [ids, setIds] = useState<number[]>(post?.people || fits("brides"));
  return (
    <form className="panel" style={{ display: "grid", gap: 14 }} onSubmit={async (e) => {
      e.preventDefault();
      if (await save({ caption: f.caption, audience: f.audience, photos: f.photos.split("\n").map((x) => x.trim()).filter(Boolean), networks: f.networks, post_at: fromMountainInput(f.at), planner_url: f.url.trim() }, ids)) close();
    }}>
      <label className="field"><span>Caption</span><textarea rows={9} maxLength={5000} value={f.caption} onChange={(e) => setF({ ...f, caption: e.target.value })} /></label>
      <label className="field"><span>Photo links, one per line</span><textarea rows={4} value={f.photos} onChange={(e) => setF({ ...f, photos: e.target.value })} /></label>
      <div className="grid g3" style={{ gap: 12 }}>
        <label className="field"><span>Who it&apos;s for</span><select value={f.audience} onChange={(e) => { const a = e.target.value as Audience; setF({ ...f, audience: a }); if (!post) setIds(fits(a)); }}><option value="brides">Brides</option><option value="families">Families</option></select></label>
        <label className="field"><span>Date and time (Mountain)</span><input type="datetime-local" value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} /></label>
        <label className="field"><span>Where it posts</span><input value={f.networks} maxLength={100} onChange={(e) => setF({ ...f, networks: e.target.value })} /></label>
      </div>
      <label className="field"><span>Metricool link (only you see this)</span><input type="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} /></label>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="legend">Reviewers</legend>
        {people.filter((x) => x.active || ids.includes(x.id)).map((x) => <label key={x.id} style={{ display: "block" }}><input type="checkbox" checked={ids.includes(x.id)} onChange={(e) => setIds(e.target.checked ? [...ids, x.id] : ids.filter((i) => i !== x.id))} /> {x.name}</label>)}
        {!people.length && <span className="small muted">Add reviewers above first.</span>}
      </fieldset>
      {post && <p className="small muted" style={{ margin: 0 }}>Changing the caption, photos, or audience clears past approvals and asks everyone to look again.</p>}
      <div className="row"><button className="btn btn-dark btn-sm" disabled={!f.caption.trim()}>Save post</button><button type="button" className="btn btn-line btn-sm" onClick={close}>Cancel</button></div>
    </form>
  );
}
