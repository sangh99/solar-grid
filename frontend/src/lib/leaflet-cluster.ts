import L, { pinGlobalLeaflet } from "./leaflet";
import * as plugin from "leaflet.markercluster";

/**
 * The plugin's UMD body patches the *global* `L` (`L.MarkerClusterGroup`, `L.MarkerCluster`,
 * `L.DistanceGrid`, `L.QuickHull`, `L.markerClusterGroup`) and its methods read that global on
 * every call. `./leaflet` pins `globalThis.L` to the one instance this app exports before this
 * module is evaluated, so plugin and page always talk about the same Leaflet.
 *
 * Registering by bare side-effect import is not enough: when the plugin ends up bound to another
 * Leaflet the page dies with `TypeError: L.MarkerClusterGroup is not a constructor`. So the
 * attachment is asserted here, the cluster group is built from the plugin's exported constructor
 * rather than its global-reading factory, and the caller falls back to `L.layerGroup()`.
 */
type ClusterCtor = new (options?: object) => L.FeatureGroup;
type PluginModule = { MarkerClusterGroup?: unknown; default?: { MarkerClusterGroup?: unknown } };
export type LeafletWithCluster = typeof L & {
  markerClusterGroup?: (o?: object) => L.LayerGroup;
  MarkerClusterGroup?: ClusterCtor;
};

/** The plugin's constructor when it registered against `instance`, otherwise `null`. */
export function clusterConstructor(instance: typeof L = L): ClusterCtor | null {
  const mod = plugin as PluginModule;
  const candidate = mod.MarkerClusterGroup ?? mod.default?.MarkerClusterGroup
    ?? (instance as LeafletWithCluster).MarkerClusterGroup;
  if (typeof candidate !== "function") return null;
  // A copy registered against a foreign Leaflet has a foreign prototype chain; rendering with it
  // would break, so report it as unbound and let the caller fall back to a plain layer group.
  return (candidate as ClusterCtor).prototype instanceof instance.FeatureGroup
    ? (candidate as ClusterCtor) : null;
}

export function clusteringBound(instance: typeof L = L): boolean {
  return clusterConstructor(instance) !== null
    && typeof (instance as LeafletWithCluster).markerClusterGroup === "function";
}

/** Throws when clustering is not attached to `instance`; used by the build check and the tests. */
export function assertClusteringBound(instance: typeof L = L): void {
  if (!clusteringBound(instance)) {
    throw new Error("leaflet.markercluster did not attach to the page's Leaflet instance");
  }
}

/**
 * Clustered layer group, or a plain `layerGroup()` when clustering is unbound. The global is
 * re-pinned first because the plugin's methods resolve `L` from it at call time.
 */
export function markerClusterGroup(
  options: object = {}, instance: typeof L = L,
): L.LayerGroup {
  const Ctor = clusterConstructor(instance);
  if (!Ctor) return instance.layerGroup();
  pinGlobalLeaflet(instance);
  return new Ctor(options);
}

export const markerClusteringBound: boolean = clusteringBound();

if (!markerClusteringBound) {
  console.error(
    "[leaflet] leaflet.markercluster did not attach to the page's Leaflet instance — " +
    "the Grid map will render unclustered pins.",
  );
}

export default L;
