import L from "./leaflet";
import * as clusterPlugin from "leaflet.markercluster";

/**
 * `leaflet.markercluster` is a UMD bundle whose factory resolves the bare global `L` when it
 * is *called*: `L.markerClusterGroup = function (o) { return new L.MarkerClusterGroup(o) }`.
 * Any script that reassigns `globalThis.L` after our bundle has run (analytics snippet, the
 * preview's screenshot inspector, a browser extension) then makes that factory read a foreign
 * object and throw `TypeError: L.MarkerClusterGroup is not a constructor` — the production
 * incident this module exists to prevent.
 *
 * Instead of trusting the global, bind the plugin's exported constructor to *our* instance in
 * a closure, so nothing is resolved globally at call time.
 */
type PluginModule = {
  MarkerClusterGroup?: unknown;
  default?: { MarkerClusterGroup?: unknown };
};
type ClusterConstructor = new (options?: object) => L.LayerGroup;
export type LeafletWithCluster = typeof L & {
  markerClusterGroup?: (options?: object) => L.LayerGroup;
  MarkerClusterGroup?: unknown;
};

function pluginConstructor(mod: PluginModule): ClusterConstructor | undefined {
  const candidate = mod.MarkerClusterGroup ?? mod.default?.MarkerClusterGroup;
  return typeof candidate === "function" ? (candidate as ClusterConstructor) : undefined;
}

/**
 * Wires the clustering factory onto `target` (our `L` by default). Returns false — never
 * throws — when the plugin is missing or registered against a different Leaflet, so the page
 * can keep its `L.layerGroup()` fallback.
 */
export function bindClustering(target: LeafletWithCluster = L as LeafletWithCluster): boolean {
  const Ctor = pluginConstructor(clusterPlugin as PluginModule)
    ?? (target.MarkerClusterGroup as ClusterConstructor | undefined);
  if (typeof Ctor !== "function") return false;
  // A copy that registered against a foreign Leaflet has a foreign prototype chain; using it
  // would break rendering, so refuse it and let the caller fall back.
  if (!(Ctor.prototype instanceof target.FeatureGroup)) return false;
  target.markerClusterGroup = (options?: object) => new Ctor(options);
  return true;
}

export function clusteringBound(target: LeafletWithCluster = L as LeafletWithCluster): boolean {
  return typeof target.markerClusterGroup === "function";
}

/** Throws when the plugin is not wired to this Leaflet instance; used by tests and the build check. */
export function assertClusteringBound(target: LeafletWithCluster = L as LeafletWithCluster): void {
  if (!clusteringBound(target)) {
    throw new Error("leaflet.markercluster is not bound to the exported Leaflet instance");
  }
}

if (!bindClustering()) {
  console.error(
    "[leaflet] leaflet.markercluster did not attach to the page's Leaflet instance — " +
    "the Grid map will render unclustered pins.",
  );
}

export default L;
