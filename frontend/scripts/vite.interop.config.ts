import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// Lib build of the Leaflet/plugin seam only: the app build is `vite build`, this one emits a
// bundle whose module graph the build check can import and execute.
export default defineConfig({
  root: fileURLToPath(new URL("..", import.meta.url)),
  logLevel: "warn",
  build: {
    outDir: ".interop-build",
    emptyOutDir: true,
    minify: true,
    lib: { entry: "src/lib/leaflet-cluster.ts", formats: ["es"], fileName: "leaflet-cluster" },
  },
});
