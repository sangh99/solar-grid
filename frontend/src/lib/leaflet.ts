import L from "leaflet";

/**
 * `leaflet.markercluster` is a UMD bundle: its whole body, and every prototype method it defines,
 * read the bare global `L`. Leaflet's ESM entry only sets that global from inside its own bundle,
 * and a later classic script (analytics snippet, preview inspector, browser extension) can
 * reassign or re-declare it — that is what turned `L.markerClusterGroup()` into
 * `TypeError: L.MarkerClusterGroup is not a constructor` in production.
 *
 * So publish the instance here, non-writable and non-configurable, before any plugin module is
 * evaluated: a later `window.L = …` is then a silent no-op instead of a live instance swap.
 * Best effort — a page that already locked `globalThis.L` must not blank the dashboard, so a
 * failure warns and the map falls back to unclustered pins.
 */
export function pinGlobalLeaflet(instance: typeof L = L): boolean {
  const current = Object.getOwnPropertyDescriptor(globalThis, "L");
  if (current?.value === instance && !current.writable && !current.configurable) return true;
  try {
    Object.defineProperty(globalThis, "L", {
      value: instance, writable: false, configurable: false, enumerable: false,
    });
    return true;
  } catch {
    console.warn("[leaflet] could not pin globalThis.L; keeping the pinned instance.");
    return false;
  }
}

pinGlobalLeaflet(L);

export default L;
