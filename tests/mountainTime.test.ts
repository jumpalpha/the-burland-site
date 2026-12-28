import { describe, expect, it } from "vitest";
import { fromMountainInput, toMountainInput } from "../src/lib/mountainTime";

describe("Mountain Time inputs", () => {
  it("handles winter and summer", () => {
    expect(fromMountainInput("2026-12-30T18:30")).toBe("2026-12-31T01:30:00.000Z");
    expect(fromMountainInput("2027-07-01T18:30")).toBe("2027-07-02T00:30:00.000Z");
    expect(toMountainInput("2026-12-31T01:30:00Z")).toBe("2026-12-30T18:30");
  });
  it("leaves empty dates empty", () => { expect(fromMountainInput("")).toBe(""); expect(toMountainInput(null)).toBe(""); });
});
