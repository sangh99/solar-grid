import { describe, expect, it } from "vitest";
import { formatArea, formatCapacity, formatDate, formatNumber, initials, stateLabel } from "./format";

describe("format helpers", () => {
  it("formats capacities with kWp/kVA units", () => {
    expect(formatCapacity(9.8, 8)).toBe("9.8 kWp / 8 kVA");
    expect(formatCapacity(12.4, 10)).toBe("12.4 kWp / 10 kVA");
    expect(formatCapacity(null)).toBe("—");
  });

  it("formats ISO dates and empty values", () => {
    expect(formatDate("2026-11-14T09:02:00")).toBe("2026-11-14");
    expect(formatDate(null)).toBe("—");
  });

  it("formats area and numbers", () => {
    expect(formatArea(124)).toBe("124 m²");
    expect(formatArea(0)).toBe("—");
    expect(formatNumber(7, 2)).toBe("7.00");
  });

  it("derives initials and state labels", () => {
    expect(initials("Anna Schmidt")).toBe("AS");
    expect(stateLabel.APPROVED_WITH_CONDITIONS).toBe("Conditions");
  });
});
