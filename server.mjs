// Local preview that behaves like GitHub Pages for this repo.
// Run:  node server.mjs   then open http://localhost:5179/cutboss/
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "docs");
const BASE = "/cutboss";
const PORT = Number(process.env.PORT) || 5179;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".webmanifest": "application/manifest+json",
};

function send(res, status, file) {
  res.writeHead(status, {
    "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
    "Cache-Control": "no-cache",
  });
  fs.createReadStream(file).pipe(res);
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = decodeURIComponent(url.pathname);
    if (p === "/" || p === BASE) {
      res.writeHead(301, { Location: BASE + "/" });
      return res.end();
    }
    if (!p.startsWith(BASE + "/")) {
      res.writeHead(404);
      return res.end("Not found");
    }
    p = p.slice(BASE.length);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(ROOT, path.normalize(p));
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    // Same lookup order as GitHub Pages: exact file, then "<path>.html", then 404.html.
    for (const f of [file, file + ".html"]) {
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return send(res, 200, f);
    }
    send(res, 404, path.join(ROOT, "404.html"));
  })
  .listen(PORT, () => console.log(`CutBoss running at http://localhost:${PORT}${BASE}/`));
