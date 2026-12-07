import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? filesUnder(full) : [full];
  });
}

/**
 * After the build, tell the offline worker about every built file so the whole app is saved
 * on the first visit. The cache name is a fingerprint of the build, so a new build replaces
 * the old saved copy.
 */
function precacheEverything(): Plugin {
  let outDir = "dist";
  return {
    name: "onesixteenth-precache",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      // dist/ for a normal build, docs/ for the GitHub Pages build.
      const dist = resolve(import.meta.dirname, outDir);
      const swPath = join(dist, "sw.js");
      const files = filesUnder(dist)
        .map((f) => relative(dist, f).split("\\").join("/"))
        // Not part of the app: the worker itself, and two files only GitHub Pages reads.
        .filter((f) => f !== "sw.js" && f !== "404.html" && f !== ".nojekyll")
        .sort();
      const fingerprint = createHash("sha256");
      for (const f of files) fingerprint.update(f).update(readFileSync(join(dist, f)));
      const urls = ["./", ...files.map((f) => `./${f}`)];
      const sw = readFileSync(swPath, "utf8");
      const out = sw
        .replace('const CACHE = "onesixteenth-dev";', `const CACHE = "onesixteenth-${fingerprint.digest("hex").slice(0, 12)}";`)
        .replace('const PRECACHE = ["./", "./index.html"];', `const PRECACHE = ${JSON.stringify(urls)};`);
      if (out === sw) throw new Error("sw.js: the CACHE / PRECACHE lines were not found");
      writeFileSync(swPath, out);
    },
  };
}

export default defineConfig({
  // Relative paths, so the same build runs from any folder (GitHub Pages, a preview folder, a phone).
  base: "./",
  plugins: [react(), tailwindcss(), precacheEverything()],
  resolve: {
    alias: { "@": resolve(import.meta.dirname, "src") },
  },
});
