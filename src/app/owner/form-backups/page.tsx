import Link from "next/link";
import { OwnerGate } from "@/components/floorplan/OwnerGate";
import { FormBackups } from "@/components/owner/FormBackups";
import { meta } from "@/lib/seo";

export const metadata = meta({ title: "Form Backups", description: "Website forms that didn't reach the Burland inbox.", path: "/owner/form-backups", noindex: true });

export default function FormBackupsPage() {
  return (
    <OwnerGate title="Form backups">
      <section style={{ paddingTop: 128 }}>
        <div className="container">
          <div className="eyebrow"><Link href="/owner">Owner toolkit</Link> · Form backups</div>
          <h1 style={{ fontSize: "clamp(2rem,4vw,2.6rem)" }}>Form backups</h1>
          <p className="lede" style={{ marginBottom: 22 }}>Website forms that couldn&apos;t reach the Burland inbox. The visitor saw an error and buttons to email, text, or call, but they may not have. Reach out to anyone not marked handled.</p>
          <FormBackups />
        </div>
      </section>
    </OwnerGate>
  );
}
