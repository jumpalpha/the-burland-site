import { afterEach, describe, expect, it, vi } from "vitest";
import { dateChunks, loadAvailability, parseEvents } from "@/lib/availability";
import { diffDays } from "@/lib/dates";
import { quote } from "@/lib/pricing";

const ev = (start: string, end: string, allDay = true, kind = "busy") => ({ allDay, start, end, kind });
afterEach(() => vi.unstubAllGlobals());

describe("booked dates", () => {
  it("reads two years in pieces the calendar script accepts, with no gaps", () => {
    const c = dateChunks("2027-01-01", "2028-12-31");
    expect(c[0][0]).toBe("2027-01-01");
    expect(c[c.length - 1][1]).toBe("2028-12-31");
    for (const [a, b] of c) expect(diffDays(a, b)).toBeLessThan(400);
    for (let i = 1; i < c.length; i++) expect(diffDays(c[i - 1][1], c[i][0])).toBe(1);
  });

  it("joins every piece", async () => {
    let n = 0;
    vi.stubGlobal("fetch", async () => ({ json: async () => ({ ok: true, events: n++ ? [ev("20280205", "20280206")] : [ev("20270108", "20270109")] }) }));
    const a = await loadAvailability("2027-01-01", "2028-12-31", "https://x.test/feed");
    expect(a.live).toBe(true);
    expect([...a.busy].sort()).toEqual(["2027-01-08", "2028-02-05"]);
  });

  it("falls back when the calendar can't be read", async () => {
    vi.stubGlobal("fetch", async () => ({ json: async () => { throw new Error("html"); } }));
    expect((await loadAvailability("2027-01-01", "2027-02-01", "https://x.test/feed")).live).toBe(false);
  });

  it("refuses a stay that includes a booked night, but allows leaving that day", () => {
    const busy = [...parseEvents([ev("20270205", "20270207")]).busy];
    const q = (start: string, end: string) => quote({ mode: "overnight", start, end, busy }).problems;
    expect(q("2027-02-05", "2027-02-06")).toEqual(["That night is already booked."]);
    expect(q("2027-02-04", "2027-02-08")).toEqual(["Some of those nights are already booked."]);
    expect(q("2027-02-03", "2027-02-05")).toEqual([]);
    expect(quote({ mode: "hourly", start: "2027-02-05", hours: 3, busy }).ok).toBe(false);
  });
});
