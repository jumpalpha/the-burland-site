import { describe, expect, it } from "vitest";
import { cleanFields, failMessage, mailtoFor } from "../src/lib/forms";

describe("form fallback", () => {
  it("drops empty and spam-check fields", () => {
    expect(cleanFields({ name: "Ann", phone: "", _gotcha: "", t0: 1, agree: true, x: false, y: undefined }))
      .toEqual({ name: "Ann", agree: "yes" });
  });

  it("builds a mailto to the Burland inbox with the visitor's details", () => {
    const m = mailtoFor("rental", { name: "Ann Lee", email: "ann@example.com", start_date: "2027-02-12" });
    expect(m.startsWith("mailto:burlandevents@gmail.com?subject=")).toBe(true);
    const body = decodeURIComponent(m.split("&body=")[1]);
    expect(decodeURIComponent(m.split("subject=")[1].split("&")[0])).toBe("Rental details from Ann Lee");
    expect(body).toContain("start date: 2027-02-12");
    expect(body).toContain("email: ann@example.com");
  });

  it("keeps long emails short enough for phone mail apps", () => {
    const m = mailtoFor("inquiry", { name: "A", message: "x".repeat(5000) });
    expect(decodeURIComponent(m.split("&body=")[1]).length).toBeLessThan(1900);
  });

  it("tells the visitor their details are kept and how to send them", () => {
    const t = failMessage({ ok: false, reason: "blocked", backedUp: true });
    expect(t).toContain("still filled in");
    expect(t).toContain("saved a copy");
    expect(failMessage({ ok: false, reason: "timeout" })).toContain("too long");
  });

  it("explains a failed person-check and keeps the email fallback", () => {
    const t = failMessage({ ok: false, reason: "captcha" });
    expect(t).toContain("real person");
    expect(t).toContain("still filled in");
    expect(t).toContain("Email my details");
  });

  it("keeps the captcha answer out of backups and emails", () => {
    expect(cleanFields({ name: "Ann", cf_token: "abc" })).toEqual({ name: "Ann" });
  });
});
