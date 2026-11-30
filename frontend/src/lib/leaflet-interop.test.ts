import { describe, expect, it } from "vitest";
import L from "./leaflet-cluster";

/**
 * The production break, reproduced with the real packages: `leaflet.markercluster` is a UMD
 * bundle whose factory reads the bare global `L` (`L.markerClusterGroup = function (o) { return
 * new L.MarkerClusterGroup(o) }`). Any later classic script that reassigns or re-declares
 * `globalThis.L` makes it resolve a foreign object and throw
 * `TypeError: L.MarkerClusterGroup is not a constructor`.
 *
 * Only the module's default export is used here, so this file runs against the pre-fix code and
 * has to fail there.
 */
describe("Leaflet/plugin interop seam", () => {
  it("keeps the cluster factory building groups on the exported L after a global swap", () => {
    const clobber = () => {
      try { (globalThis as unknown as { L: unknown }).L = { Marker: class NotLeaflet {} }; }
      catch { /* pinned: the swap cannot land, which is the point */ }
    };
    clobber();

    const factory = (L as unknown as { markerClusterGroup: (o?: object) => unknown })
      .markerClusterGroup;
    expect(() => factory.call(L, {})).not.toThrow();
    expect(factory.call(L, {})).toBeInstanceOf((L as unknown as { FeatureGroup: new () => object }).FeatureGroup);
  });

  it("wires the plugin's constructor onto the exported L", () => {
    const ctor = (L as unknown as { MarkerClusterGroup?: unknown }).MarkerClusterGroup;
    expect(typeof ctor).toBe("function");
    const factory = (L as unknown as { markerClusterGroup?: unknown }).markerClusterGroup;
    expect(factory).toBeTypeOf("function");
  });
});
