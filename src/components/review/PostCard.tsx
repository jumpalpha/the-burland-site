"use client";
import type { ReactNode } from "react";

export type Audience = "brides" | "families";
export type Answer = "approve" | "change" | "reject";
export const ANSWER: Record<Answer, string> = { approve: "Approved", change: "Change requested", reject: "Rejected" };

export const when = (iso: string | null) => iso
  ? new Date(iso).toLocaleString("en-US", { timeZone: "America/Denver", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " MT"
  : "No date yet";

// A post roughly as it will look in the feed: photos to swipe through, then the caption.
export function PostCard({ caption, audience, photos, networks, post_at, badge, children }: {
  caption: string; audience: Audience; photos: string[]; networks: string; post_at: string | null; badge?: ReactNode; children?: ReactNode;
}) {
  return (
    <article className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "18px 20px 14px" }}>
        <div className="row" style={{ gap: 8, justifyContent: "space-between" }}>
          <span className="chip">{audience === "brides" ? "For brides" : "For families"}</span>{badge}
        </div>
        <div className="small muted" style={{ marginTop: 8 }}>{when(post_at)} · {networks}</div>
      </div>
      {photos.length > 0 && (
        <>
          <div tabIndex={0} role="group" aria-label={`${photos.length} photos, scroll sideways`} style={{ display: "flex", overflowX: "auto", scrollSnapType: "x mandatory", background: "var(--sand-2)" }}>
            {photos.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src + i} src={src} alt={`Photo ${i + 1} of ${photos.length}`} loading="lazy" referrerPolicy="no-referrer" style={{ flex: "0 0 100%", width: "100%", aspectRatio: "4 / 3", objectFit: "cover", scrollSnapAlign: "start" }} />
            ))}
          </div>
          {photos.length > 1 && <div className="small muted" style={{ padding: "8px 20px 0" }}>{photos.length} photos. Swipe to see them all.</div>}
        </>
      )}
      <div style={{ padding: "14px 20px 20px" }}>
        <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0 }}>{caption}</p>
        {children}
      </div>
    </article>
  );
}
