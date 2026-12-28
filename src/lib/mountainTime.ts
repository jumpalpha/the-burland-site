// <input type="datetime-local"> values read as Mountain Time, whatever zone the device is in.
const TZ = "America/Denver";
const parts = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((p) => [p.type, p.value]));

export function toMountainInput(iso?: string | null): string {
  if (!iso) return "";
  const p = parts(new Date(iso));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function fromMountainInput(v: string): string {
  if (!v) return "";
  const want = Date.parse(v + "Z");
  let t = want;
  for (let i = 0; i < 2; i++) t += want - Date.parse(toMountainInput(new Date(t).toISOString()) + "Z");
  return new Date(t).toISOString();
}
