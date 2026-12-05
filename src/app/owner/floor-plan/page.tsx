import { FloorEditor } from "@/components/floorplan/FloorEditor";
import { OwnerGate } from "@/components/floorplan/OwnerGate";
import Link from "next/link";
import { meta } from "@/lib/seo";

export const metadata = meta({ title: "Floor Plan Editor", description: "Owner floor plan editor.", path: "/owner/floor-plan", noindex: true });

export default function FloorPlanEditorPage() {
  return (
    <OwnerGate>
      <section style={{ paddingTop: 128 }}>
        <div className="container">
          <div className="eyebrow"><Link href="/owner">Owner toolkit</Link> · Floor plan</div>
          <h1 style={{ fontSize: "clamp(2rem,4vw,2.6rem)" }}>Floor plan editor</h1>
          <p className="lede" style={{ marginBottom: 22 }}>Fix walls, names, sizes, and photos to match the building after the renovation. Your work is kept in this browser as you go. Press Save &amp; publish to put it live on the website right away.</p>
          <FloorEditor />
        </div>
      </section>
    </OwnerGate>
  );
}
