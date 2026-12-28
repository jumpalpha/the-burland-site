import Link from "next/link";
import { OwnerGate } from "@/components/floorplan/OwnerGate";
import { ReviewOwner } from "@/components/review/ReviewOwner";
import { meta } from "@/lib/seo";

export const metadata = meta({ title: "Post Review", description: "Owner review of social posts.", path: "/owner/post-review", noindex: true });

export default function PostReviewOwnerPage() {
  return (
    <OwnerGate title="Post review">
      <section style={{ paddingTop: 128 }}>
        <style>{".sticky-cta{display:none}"}</style>
        <div className="container narrow" style={{ maxWidth: 860 }}>
          <div className="eyebrow"><Link href="/owner">Owner toolkit</Link> · Post review</div>
          <h1 style={{ fontSize: "clamp(2rem,4vw,2.6rem)" }}>Post review</h1>
          <p className="lede" style={{ marginBottom: 22 }}>Outside professionals give their opinion. You make the final call. A post nobody answers simply waits for you.</p>
          <ReviewOwner />
        </div>
      </section>
    </OwnerGate>
  );
}
