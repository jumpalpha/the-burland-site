// The live floor plan lives in Supabase (worst-songs project, burland_tools schema), reached only through
// the floorplan_* RPCs. Saving checks the owner passcode on the server, so the passcode is never in the page.
// src/lib/floorplan.json stays as the fallback the site is built with.
import type { FloorPlan } from "./floorplan";
import { validatePlan } from "./floorplan";

const SB_URL = "https://vvjgriwldvnqnlgzvnvs.supabase.co";
const SB_KEY = "sb_publishable_wns9aERfjHvFgMla8vB6Lw_shmufhsx";
export const OWNER_PASS_KEY = "burland-owner-fp-pass";

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SB_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!r.ok) {
    let m = "";
    try { m = (await r.json()).message || ""; } catch {}
    throw new Error(m || `HTTP ${r.status}`);
  }
  return (await r.json()) as T;
}

export async function getLivePlan(): Promise<FloorPlan | null> {
  try {
    const r = await rpc<{ plan: FloorPlan; updated_at: string } | null>("floorplan_get", {});
    return r && !validatePlan(r.plan).length ? r.plan : null;
  } catch { return null; }
}

export const checkPasscode = (passcode: string) => rpc<boolean>("floorplan_check", { p_passcode: passcode });
export const savePlan = (passcode: string, plan: FloorPlan) => rpc<string>("floorplan_save", { p_passcode: passcode, p_plan: plan });
export const changePasscode = (oldPass: string, newPass: string) => rpc<boolean>("floorplan_set_passcode", { p_old: oldPass, p_new: newPass });

export function savedPasscode(): string {
  try { return localStorage.getItem(OWNER_PASS_KEY) || ""; } catch { return ""; }
}
export function rememberPasscode(p: string) {
  try { if (p) localStorage.setItem(OWNER_PASS_KEY, p); else localStorage.removeItem(OWNER_PASS_KEY); localStorage.removeItem("burland-owner-fp-ok"); } catch {}
}
