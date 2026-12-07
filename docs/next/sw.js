/* OneSixteenth: keep the app working with no signal.
   Install: save every built file, so the app is complete offline after the first visit.
   Pages: try the network first so updates arrive, fall back to the saved copy.
   Everything else from this site (scripts, styles, fonts, woods): saved copy
   first, since built files carry a fingerprint in their name.

   The two constants below are rewritten by the build (see vite.config.ts): the cache gets
   a name unique to the build, and the list becomes every file in dist/. */
const CACHE = "onesixteenth-ea34bd267cd6";
const PRECACHE = ["./","./assets/barlow-condensed-latin-600-normal-BFJEwTuo.woff","./assets/barlow-condensed-latin-600-normal-DepVgxBB.woff2","./assets/barlow-condensed-latin-700-normal-Dmwat-ge.woff","./assets/barlow-condensed-latin-700-normal-v1xN8_Wq.woff2","./assets/barlow-condensed-latin-ext-600-normal-18ESti3H.woff2","./assets/barlow-condensed-latin-ext-600-normal-Clv9cIcR.woff","./assets/barlow-condensed-latin-ext-700-normal-BIHFfxf0.woff","./assets/barlow-condensed-latin-ext-700-normal-CwuXbfVR.woff2","./assets/barlow-condensed-vietnamese-600-normal-A5AYRdjN.woff2","./assets/barlow-condensed-vietnamese-600-normal-CNlPk46_.woff","./assets/barlow-condensed-vietnamese-700-normal-DYeBwlKR.woff2","./assets/barlow-condensed-vietnamese-700-normal-DhIzd8Tb.woff","./assets/barlow-latin-400-normal-fsAxiSwU.woff","./assets/barlow-latin-400-normal-qiz4-Cze.woff2","./assets/barlow-latin-500-normal-BPAOfeC8.woff2","./assets/barlow-latin-500-normal-C1h8hMer.woff","./assets/barlow-latin-600-normal-CNwfPWQD.woff","./assets/barlow-latin-600-normal-DILqtrty.woff2","./assets/barlow-latin-ext-400-normal-CvBsJvxq.woff","./assets/barlow-latin-ext-400-normal-HxX4XjxC.woff2","./assets/barlow-latin-ext-500-normal-CJPcKP2Q.woff","./assets/barlow-latin-ext-500-normal-DOaysfXq.woff2","./assets/barlow-latin-ext-600-normal-B8NK_A3D.woff2","./assets/barlow-latin-ext-600-normal-DMVRjfRT.woff","./assets/barlow-vietnamese-400-normal-BFeobeCK.woff","./assets/barlow-vietnamese-400-normal-Dpl4UHAZ.woff2","./assets/barlow-vietnamese-500-normal-GNfB7rCE.woff","./assets/barlow-vietnamese-500-normal-zTViEIzf.woff2","./assets/barlow-vietnamese-600-normal-CA_GiK2e.woff","./assets/barlow-vietnamese-600-normal-DcjprdFV.woff2","./assets/cherry-D7gLKMPs.webp","./assets/ebony-BdZsJ_fP.webp","./assets/index-CVwY5WZ2.js","./assets/index-D2x_Xf1z.css","./assets/maple-Dntokb8J.webp","./assets/purpleheart-BVh_aC4Y.webp","./favicon.svg","./icon-192.png","./icon-512.png","./index.html","./manifest.webmanifest"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // One at a time and best effort: a single failed file must not block the install.
      Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => {}))),
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const fresh = await fetch(req);
          if (fresh.ok) cache.put("./index.html", fresh.clone());
          return fresh;
        } catch {
          return (await cache.match("./index.html")) || (await cache.match("./")) || Response.error();
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const fresh = await fetch(req);
      if (fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    })(),
  );
});
