import L from "leaflet";

// `leaflet.markercluster` is a UMD bundle that reads the global `L`, and Leaflet's ESM
// entry never sets one. Publish ours before any plugin module is evaluated.
(globalThis as unknown as { L: typeof L }).L = L;

export default L;
