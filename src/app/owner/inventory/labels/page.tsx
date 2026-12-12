import { OwnerGate } from "@/components/floorplan/OwnerGate";
import { InventoryLabels } from "@/components/inventory/InventoryLabels";
import { meta } from "@/lib/seo";

export const metadata = meta({ title: "Storage Labels", description: "Printable storage labels.", path: "/owner/inventory/labels", noindex: true });

export default function LabelsPage() {
  return (
    <OwnerGate title="Storage labels">
      <section style={{ paddingTop: 128 }}>
        <div className="container">
          <h1 className="no-print" style={{ fontSize: "clamp(2rem,4vw,2.6rem)" }}>Storage labels</h1>
          <p className="lede no-print" style={{ marginBottom: 18 }}>One label per drawer, cupboard, and shelf. Print, cut, and tape inside each door.</p>
          <InventoryLabels />
        </div>
      </section>
    </OwnerGate>
  );
}
