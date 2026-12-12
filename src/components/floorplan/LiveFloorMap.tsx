"use client";
import { useEffect, useState } from "react";
import { FloorMap } from "./FloorMap";
import { publicPlan, type FloorPlan } from "@/lib/floorplan";
import { getLivePlan } from "@/lib/floorplanLive";
import type { Inventory } from "@/lib/inventory";
import { getLiveInventory } from "@/lib/inventoryLive";

// Shows the built-in plan and inventory right away, then switches to the latest saved copies from the editors.
export function LiveFloorMap({ initial, inventory: initialInv }: { initial: FloorPlan; inventory?: Inventory }) {
  const [plan, setPlan] = useState(initial);
  const [inventory, setInventory] = useState(initialInv);
  useEffect(() => {
    getLivePlan().then((p) => { if (p) setPlan(publicPlan(p)); });
    getLiveInventory().then((i) => { if (i) setInventory(i); });
  }, []);
  return <FloorMap plan={plan} inventory={inventory} />;
}
