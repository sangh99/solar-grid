import { describe, expect, it } from "vitest";
import { mappableMarkers } from "./AdminDashboardPage";
import type { Marker } from "../api/types";

function marker(id: number, lat: number, lng: number): Marker {
  return {
    id, reference: `SG-2026-${1000 + id}`, lat, lng, city: "Berlin", country: "DE",
    status: "SUBMITTED", color: "chart-1", kwp: 9.8, applicant: "anna.schmidt",
  };
}

describe("mappableMarkers", () => {
  it("drops non-finite and (0,0) markers before the bounds are fitted", () => {
    const kept = mappableMarkers([
      marker(1, 52.52, 13.405),
      marker(2, 0, 0),
      marker(3, Number.NaN, 13.4),
      marker(4, 48.13, Number.POSITIVE_INFINITY),
      marker(5, 48.85, 2.35),
    ]);
    expect(kept.map((m) => m.id)).toEqual([1, 5]);
  });

  it("returns nothing when every marker is unusable", () => {
    expect(mappableMarkers([marker(1, 0, 0), marker(2, Number.NaN, 1)])).toEqual([]);
  });
});
