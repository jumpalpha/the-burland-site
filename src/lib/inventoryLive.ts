// Live room inventory in Supabase (burland_tools schema), reached only through the inventory_* RPCs.
// Reading the public copy needs no passcode; the owner copy and saving check the owner passcode on the server.
import { rpc } from "./floorplanLive";
import { validateInventory, type Inventory } from "./inventory";

/** Guest view: the server already drops private, planned and owner-only fields. */
export async function getLiveInventory(): Promise<Inventory | null> {
  try {
    const r = await rpc<{ inventory: Inventory; updated_at: string } | null>("inventory_get", {});
    return r && !validateInventory(r.inventory).length ? r.inventory : null;
  } catch { return null; }
}

/** Everything, for the owner editor. null means nothing saved yet. */
export async function getOwnerInventory(passcode: string): Promise<{ inventory: Inventory; updated_at: string } | null> {
  const r = await rpc<{ inventory: Inventory; updated_at: string } | null>("inventory_get_owner", { p_passcode: passcode });
  return r && !validateInventory(r.inventory).length ? r : null;
}

export const saveInventory = (passcode: string, inventory: Inventory) =>
  rpc<string>("inventory_save", { p_passcode: passcode, p_inventory: inventory });
