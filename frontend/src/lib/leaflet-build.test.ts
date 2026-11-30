import { describe, expect, it } from "vitest";
// @ts-expect-error -- plain ESM build script, no types
import { checkInterop } from "../../scripts/check-leaflet-interop.mjs";

/**
 * Runs real `vite build` output through the interop check: a future Vite/Rollup change that
 * reorders the Leaflet global, duplicates Leaflet, or drops the fallback fails here even though
 * every source-level test still passes.
 */
describe("emitted Leaflet/plugin bundle", () => {
  it("clusters on the app's Leaflet and keeps the unclustered fallback reachable", async () => {
    await expect(checkInterop()).resolves.toBeUndefined();
  }, 180_000);
});
