import { describe, expect, it, vi } from "vitest";
import leaflet from "leaflet";
import L, { pinGlobalLeaflet } from "./leaflet";
import {
  assertClusteringBound, clusterConstructor, clusteringBound, markerClusterGroup,
} from "./leaflet-cluster";

/**
 * Real `leaflet` + `leaflet.markercluster` — no mocked plugin, no mocked SDK. The production
 * incident was a UMD interop split (`TypeError: L.MarkerClusterGroup is not a constructor` when
 * the plugin's global-reading factory resolved a different Leaflet), so these tests fail if the
 * plugin is not attached to the exported `L`, or if its constructor is not the exported one.
 */
const clusterCtor = () => (L as unknown as { MarkerClusterGroup?: new () => unknown }).MarkerClusterGroup;

describe("leaflet-cluster registration", () => {
  it("attaches the plugin to the exported Leaflet and clusters through it", () => {
    expect(clusteringBound()).toBe(true);
    assertClusteringBound();
    expect(clusterConstructor()).toBe(clusterCtor());
    const group = markerClusterGroup({ maxClusterRadius: 40 });
    // a plain L.layerGroup() fallback would not be a MarkerClusterGroup
    expect(group).toBeInstanceOf(clusterCtor() as never);
    expect(group).toBeInstanceOf(L.FeatureGroup);
  });

  it("pins globalThis.L to the instance the plugin closes over, so nothing can swap it", () => {
    expect(pinGlobalLeaflet()).toBe(true);
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "L");
    expect(descriptor?.value).toBe(L);
    expect(descriptor?.writable).toBe(false);
    expect(descriptor?.configurable).toBe(false);

    // the clobber that caused the incident cannot land: strict code throws, sloppy code no-ops,
    // and either way the plugin keeps resolving the instance it was patched onto
    expect(() => { (globalThis as unknown as { L: unknown }).L = { Marker: class NotLeaflet {} }; })
      .toThrow(/read only|not extensible|Cannot assign/);
    expect((globalThis as unknown as { L: unknown }).L).toBe(L);

    // the plugin's own UMD factory still builds a cluster group against our L
    const group = (L as unknown as { markerClusterGroup: (o?: object) => L.LayerGroup })
      .markerClusterGroup({ showCoverageOnHover: false });
    expect(group).toBeInstanceOf(clusterCtor() as never);
  });

  it("refuses a constructor registered against a different Leaflet and falls back", () => {
    class ForeignFeatureGroup {}
    const foreign = {
      FeatureGroup: ForeignFeatureGroup,
      layerGroup: vi.fn(() => ({ fallback: true })),
    } as unknown as typeof L;

    expect(clusterConstructor(foreign)).toBeNull();
    expect(clusteringBound(foreign)).toBe(false);
    expect(() => assertClusteringBound(foreign)).toThrow(/did not attach/);

    // unattached: the page keeps rendering, on a plain layer group
    const group = markerClusterGroup({}, foreign);
    expect(foreign.layerGroup).toHaveBeenCalledTimes(1);
    expect(group).toEqual({ fallback: true });
  });

  it("ships the same Leaflet instance the rest of the app imports", () => {
    expect(L).toBe(leaflet);
  });
});
