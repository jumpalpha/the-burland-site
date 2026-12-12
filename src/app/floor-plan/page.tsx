import { EditButton } from "@/components/floorplan/EditButton";
import { LiveFloorMap } from "@/components/floorplan/LiveFloorMap";
import { FLOOR_PLAN, publicPlan } from "@/lib/floorplan";
import { INVENTORY, publicInventory } from "@/lib/inventory";
import { meta } from "@/lib/seo";

export const metadata = meta({
  title: "Floor Plan",
  description: "Find your way around The Burland: the ballroom, kitchen and dining, suites, and lounges on each level.",
  path: "/floor-plan",
});

export default function FloorPlanPage() {
  return (
    <section style={{ paddingTop: 128 }}>
      <div className="container">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div className="eyebrow">Floor plan</div>
          <EditButton />
        </div>
        <h1 style={{ fontSize: "clamp(2rem,4vw,2.8rem)" }}>Find your way around The Burland</h1>
        <p className="lede" style={{ marginBottom: 28 }}>Every level of the building, room by room. Tap a room to see its size, photos, and where to find things in its kitchen.</p>
        <LiveFloorMap initial={publicPlan(FLOOR_PLAN)} inventory={publicInventory(INVENTORY)} />
      </div>
    </section>
  );
}
