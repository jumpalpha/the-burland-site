import Link from "next/link";
import { OwnerGate } from "@/components/floorplan/OwnerGate";
import { InventoryEditor } from "@/components/inventory/InventoryEditor";
import { meta } from "@/lib/seo";

export const metadata = meta({ title: "Room Inventory", description: "Owner room inventory editor.", path: "/owner/inventory", noindex: true });

export default function InventoryPage() {
  return (
    <OwnerGate title="Room inventory">
      <section style={{ paddingTop: 128 }}>
        <div className="container">
          <div className="eyebrow"><Link href="/owner">Owner toolkit</Link> · <Link href="/owner/floor-plan">Floor plan</Link> · Room inventory</div>
          <h1 style={{ fontSize: "clamp(2rem,4vw,2.6rem)" }}>Room inventory</h1>
          <p className="lede" style={{ marginBottom: 22 }}>What&apos;s in each room and where it&apos;s kept. Guests see public items on the floor plan when they tap a room. Rooms marked &ldquo;not open yet&rdquo; stay hidden. Press Save &amp; publish to put changes live.</p>
          <InventoryEditor />
        </div>
      </section>
    </OwnerGate>
  );
}
