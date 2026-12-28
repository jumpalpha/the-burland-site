import { Reviewer } from "@/components/review/Reviewer";
import { meta } from "@/lib/seo";

export const metadata = { ...meta({ title: "Post Review", description: "Private page for invited reviewers.", path: "/review", noindex: true }), referrer: "no-referrer" as const };

export default function ReviewPage() {
  return (
    <section style={{ paddingTop: 128 }}>
      <style>{".sticky-cta{display:none}"}</style>
      <div className="container narrow" style={{ maxWidth: 640 }}>
        <div className="eyebrow">Private review</div>
        <h1 style={{ fontSize: "clamp(2rem,4vw,2.6rem)" }}>Posts to review</h1>
        <Reviewer />
      </div>
    </section>
  );
}
