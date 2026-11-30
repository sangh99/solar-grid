/**
 * Build-level interop check for the Grid map.
 *
 * A unit test cannot see a Vite/Rollup interop change, so this runs the real builds:
 *  1. `vite build` (the app) and inspects the emitted chunk: one Leaflet, one markercluster,
 *     our global published *before* the plugin IIFE, and the `layerGroup` fallback reachable.
 *  2. a lib build of the Leaflet/plugin seam, executed under jsdom with `globalThis.L` swapped for
 *     an impostor afterwards — the production incident — asserting the emitted plugin still
 *     clusters on the app's Leaflet instead of throwing
 *     `TypeError: L.MarkerClusterGroup is not a constructor`.
 *
 * Usage: node scripts/check-leaflet-interop.mjs   (wired into `npm test` via src/lib/leaflet-build.test.ts)
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { join } from "node:path";

// run from frontend/ (npm scripts and vitest both do); `import.meta.url` is re-written under vitest
const root = process.cwd();
const vite = join(root, "node_modules", ".bin", "vite");

function build(outDir, extraArgs = []) {
  rmSync(join(root, outDir), { recursive: true, force: true });
  execFileSync(vite, ["build", ...extraArgs], { cwd: root, stdio: "pipe" });
  return join(root, outDir);
}

function onlyFile(dir, extension) {
  const target = existsSync(join(dir, "assets")) ? join(dir, "assets") : dir;
  const files = readdirSync(target)
    .filter((name) => name.endsWith(extension) && !name.endsWith(".map"))
    .map((name) => join(target, name));
  if (files.length !== 1) {
    throw new Error(`expected exactly one ${extension} in ${target}, found ${files.join(", ") || "none"}`);
  }
  return files[0];
}

function assertAppChunk(bundle) {
  const code = readFileSync(bundle, "utf8");
  // minified form of the pin: Object.defineProperty(globalThis,"L",{…})
  const publish = code.indexOf('defineProperty(globalThis,"L"');
  const plugin = code.indexOf("L.MarkerClusterGroup=L.FeatureGroup.extend(");
  const factory = code.indexOf("L.markerClusterGroup=function(");
  if (publish < 0) throw new Error("the bundle never publishes globalThis.L for the UMD plugin");
  if (plugin < 0) throw new Error("the bundle does not contain the markercluster plugin body");
  if (factory < 0) throw new Error("the bundle does not contain the markerClusterGroup factory");
  if (!(publish < plugin)) {
    throw new Error(`globalThis.L is published at ${publish}, after the plugin reads it at ${plugin}`);
  }
  if (plugin > factory) throw new Error("the plugin factory is emitted before the plugin body");
  const leafletCopies = code.split('"1.9.4"').length - 1;
  if (leafletCopies !== 1) throw new Error(`expected one Leaflet copy in the bundle, found ${leafletCopies}`);
  if (!code.includes("Marker clustering is unavailable")) {
    throw new Error("the unclustered fallback warning is not reachable in the emitted bundle");
  }
}

async function assertSeamBundle(bundle) {
  const { JSDOM } = await import("jsdom");
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { pretendToBeVisual: true });
  const previous = Object.fromEntries(
    ["window", "document", "navigator"].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const key of ["window", "document", "navigator"]) {
    Object.defineProperty(globalThis, key, {
      value: key === "window" ? dom.window : dom.window[key], configurable: true, writable: true,
    });
  }
  try {
    const mod = await import(`${pathToFileURL(bundle).href}?t=${Date.now()}`);
    const L = mod.default;
    if (typeof L?.map !== "function") throw new Error("the seam bundle does not export Leaflet");

    // the incident: another classic script takes the global over after the bundle ran
    try { globalThis.L = { Marker: class NotLeaflet {} }; } catch { /* pinned: the swap cannot land */ }

    let group;
    try {
      group = mod.markerClusterGroup({ showCoverageOnHover: false });
    } catch (error) {
      throw new Error(`the emitted plugin lost its Leaflet instance: ${error.message}`);
    }
    if (!(group instanceof L.FeatureGroup)) {
      throw new Error("the emitted seam fell back to a plain layer group while clustering was expected");
    }

    // and the fallback stays available for a bundle where the plugin is genuinely absent
    const foreign = { FeatureGroup: class ForeignFeatureGroup {},
      layerGroup: () => ({ plain: true }) };
    const fallback = mod.markerClusterGroup({}, foreign);
    if (!fallback?.plain) throw new Error("the unclustered layerGroup() fallback is not reachable");
  } finally {
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

export async function checkInterop() {
  assertAppChunk(onlyFile(build("dist"), ".js"));
  const seam = onlyFile(build(".interop-build", ["--config", "scripts/vite.interop.config.ts"]), ".js");
  await assertSeamBundle(seam);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkInterop()
    .then(() => console.log("leaflet interop OK: emitted bundle clusters on the app's Leaflet"))
    .catch((error) => { console.error(`leaflet interop FAILED: ${error.message}`); process.exit(1); });
}
