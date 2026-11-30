import L from "leaflet";

// `leaflet.markercluster` is a UMD bundle that resolves the bare global `L` when it is
// evaluated, and Leaflet's ESM entry never sets one. Publish ours before any plugin module
// is evaluated. Best effort: a page that already pinned `globalThis.L` non-writable must not
// blank the app here — the plugin binding below does not depend on the global at call time.
try {
  (globalThis as unknown as { L: typeof L }).L = L;
} catch {
  console.warn("[leaflet] could not publish Leaflet as globalThis.L; keeping the pinned instance.");
}

export default L;
