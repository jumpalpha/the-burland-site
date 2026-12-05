"use client";
import { useEffect, useState } from "react";
import { FloorMap } from "./FloorMap";
import { publicPlan, type FloorPlan } from "@/lib/floorplan";
import { getLivePlan } from "@/lib/floorplanLive";

// Shows the built-in plan right away, then switches to the latest saved plan from the editor.
export function LiveFloorMap({ initial }: { initial: FloorPlan }) {
  const [plan, setPlan] = useState(initial);
  useEffect(() => { getLivePlan().then((p) => { if (p) setPlan(publicPlan(p)); }); }, []);
  return <FloorMap plan={plan} />;
}
