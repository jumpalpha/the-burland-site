import { SITE } from "./site";

// Page token the Apps Script checks (must match token_() in apps-script/Code.gs).
export const pageToken = (t0: number) => (Math.floor(t0 / 1000) * 7 + 1912).toString(36);
export const validEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim()) && s.trim().length <= 254;

export type FormKind = "inquiry" | "rental" | "guide";
type Fields = Record<string, string | number | boolean | undefined | null>;

// Why a send failed, in words a visitor can act on.
//  timeout  - no answer in time (slow phone signal, or Google was slow)
//  network  - the request never reached Google (offline, blocked)
//  blocked  - Google answered with a page instead of our script (deployment access changed: Dec 2026 outage)
//  server   - our script ran and reported an error
//  captcha  - the "are you a person" check wasn't finished, or Cloudflare didn't accept it
export type FailReason = "timeout" | "network" | "blocked" | "server" | "captcha";

// What a form needs from the Captcha component.
export type CaptchaHandle = { token: () => string; reset: () => void };

export type SendResult = {
  ok: boolean;
  data?: unknown;
  reason?: FailReason;
  backedUp?: boolean; // a copy was saved to Supabase so the owner still sees it
  mailto?: string; // a ready-to-send email with everything the visitor typed
};

const TIMEOUT_MS = 30000;
const SB_URL = "https://vvjgriwldvnqnlgzvnvs.supabase.co";
const SB_KEY = "sb_publishable_wns9aERfjHvFgMla8vB6Lw_shmufhsx";

// Never sent anywhere except the Apps Script (spam checks), so they stay out of backups and emails.
const INTERNAL = new Set(["_gotcha", "t0", "tk", "el", "form", "cf_token"]);

export function cleanFields(fields: Fields): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null || v === false || INTERNAL.has(k)) continue;
    const s = v === true ? "yes" : String(v);
    if (s.trim() !== "") out[k] = s;
  }
  return out;
}

const SUBJECT: Record<FormKind, string> = {
  inquiry: "Booking request",
  rental: "Rental details",
  guide: "Free planning guide request",
};

// A mailto: link with the visitor's details, for when the website can't send them.
export function mailtoFor(form: FormKind, fields: Fields): string {
  const f = cleanFields(fields);
  const who = f.name ? ` from ${f.name}` : "";
  const lines = Object.entries(f).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`);
  let body = "The website form didn't go through, so here are my details.\n\n" + lines.join("\n");
  if (body.length > 1800) body = body.slice(0, 1800) + "\n...";
  return `mailto:${SITE.email}?subject=${encodeURIComponent(SUBJECT[form] + who)}&body=${encodeURIComponent(body)}`;
}

export function failMessage(r: SendResult): string {
  if (r.reason === "captcha") {
    return `We couldn't confirm you're a real person. Wait for the check above the button to finish (tap it if it asks), then send again. Your details are still filled in. If it keeps happening, tap "Email my details", or call or text ${SITE.phone}.`;
  }
  const why =
    r.reason === "timeout" ? "Our form took too long to answer." :
    r.reason === "network" ? "Your device couldn't reach our form. Check your connection and try again." :
    "Our form had a problem on our end. It isn't anything you did.";
  const saved = r.backedUp ? " We saved a copy, so we'll still see it, but please also send it the quickest way below." : "";
  return `${why} Your details are still filled in.${saved} Tap "Email my details" to send them, or call or text ${SITE.phone}.`;
}

async function postToScript(body: URLSearchParams): Promise<{ ok: boolean; data?: unknown; reason?: FailReason }> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let text: string;
  try {
    const r = await fetch(SITE.formEndpoint, { method: "POST", body, signal: ctl.signal });
    text = await r.text();
  } catch (e) {
    return { ok: false, reason: (e as Error)?.name === "AbortError" ? "timeout" : "network" };
  } finally {
    clearTimeout(timer);
  }
  let j: { ok?: boolean; data?: unknown; error?: string };
  try { j = JSON.parse(text); } catch { return { ok: false, reason: "blocked" }; }
  return j.ok ? { ok: true, data: j.data } : { ok: false, reason: j.error === "captcha" ? "captcha" : "server" };
}

// Saves a copy of a failed form in Supabase (burland_tools.form_backups) so nothing is lost.
async function backup(form: FormKind, reason: FailReason, fields: Fields): Promise<boolean> {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/form_backup_save`, {
      method: "POST",
      headers: { apikey: SB_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_form: form, p_reason: reason, p_payload: { ...cleanFields(fields), page: location.pathname } }),
    });
    return r.ok;
  } catch { return false; }
}

export async function submitForm(form: FormKind, t0: number, fields: Fields, captcha?: CaptchaHandle | null): Promise<SendResult> {
  const cf = SITE.turnstileSiteKey ? captcha?.token() ?? "" : "";
  // Captcha is on but not finished yet: nothing is sent, the visitor is asked to wait or use email.
  if (SITE.turnstileSiteKey && !cf) return { ok: false, reason: "captcha", mailto: mailtoFor(form, fields) };
  const body = new URLSearchParams();
  if (cf) body.set("cf_token", cf);
  body.set("form", form);
  body.set("_gotcha", "");
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null || v === false) continue;
    body.set(k, v === true ? "yes" : String(v));
  }
  body.set("t0", String(t0));
  body.set("tk", pageToken(t0));
  body.set("el", String(Math.round((Date.now() - t0) / 1000)));
  const r = await postToScript(body);
  captcha?.reset(); // each answer works once
  if (r.ok) return r;
  // A filled trap field means a bot: don't keep a copy.
  const backedUp = fields._gotcha ? false : await backup(form, r.reason!, fields);
  return { ok: false, reason: r.reason, backedUp, mailto: mailtoFor(form, fields) };
}

export async function prefill(ref: string) {
  const r = await postToScript(new URLSearchParams({ api: "prefill", r: ref }));
  if (!r.ok || !r.data) throw new Error("prefill");
  return r.data as Record<string, string>;
}
