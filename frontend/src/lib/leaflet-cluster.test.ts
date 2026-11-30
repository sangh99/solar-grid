import { describe, expect, it, vi } from "vitest";
import L, {
  assertClusteringBound, bindClustering, clusteringBound,
} from "./leaflet-cluster";

/**
 * These tests use the real `leaflet` and `leaflet.markercluster` packages — no mocked plugin.
 * They exist because the UMD plugin's factory used to resolve the bare global `L` at call time:
 * any later script that reassigns `globalThis.L` broke it with
 * `TypeError: L.MarkerClusterGroup is not a constructor`, which is the production incident
 * this module guards against.
 */
describe("leaflet-cluster", () => {
  it("keeps the plugin bound to the exported L after another script reassigns globalThis.L", () => {
    const original = (globalThis as any).L;
    const impostor = { name: "not-leaflet", decode: () => undefined };
    try {
      (globalThis as any).L = impostor;
      // pre-fix, this factory read the clobbered global and threw "not a constructor"
      const group = (L as any).markerClusterGroup({ showCoverageOnHover: false });
      expect(group).toBeInstanceOf((L as any).FeatureGroup);
    } finally {
      (globalThis as any).L = original;
    }
  });

  it("binds the genuine plugin constructor, not a foreign copy", () => {
    assertClusteringBound();
    expect(clusteringBound()).toBe(true);
    expect((L as any).MarkerClusterGroup.prototype).toBeInstanceOf((L as any).FeatureGroup);
  });

  it("refuses to bind when the plugin registered against a different Leaflet", () => {
    const foreign = { FeatureGroup: class ForeignFeatureGroup {} } as unknown as typeof L;
    expect(bindClustering(foreign as any)).toBe(false);
    expect(clusteringBound(foreign as any)).toBe(false);
    expect(() => assertClusteringBound(foreign as any)).toThrow(/not bound/);
  });

  it("reports the unattached case instead of throwing, so the page can fall back", () => {
    const bare = { FeatureGroup: class BareFeatureGroup {} } as unknown as typeof L;
    expect(clusteringBound(bare as any)).toBe(false);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => assertClusteringBound(bare as any)).toThrow();
    error.mockRestore();
  });
});
