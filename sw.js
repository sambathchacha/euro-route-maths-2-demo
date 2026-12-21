// One complete cache per scope and version. Do not evict the current
// application while a replacement is downloading or in use in another tab.
const version = "d166ebe19a9ea987555d";
const prefix = "erm2-alps-" + self.registration.scope + "-";
const name = prefix + version;
const hash = async (b) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const manifest = await fetch("./pack.json", { cache: "no-store" });
      if (!manifest.ok) throw Error("Pack inaccessible");
      const data = await manifest.clone().json();
      if (
        data.version !== version ||
        !(
          await hash(new TextEncoder().encode(JSON.stringify(data.files)))
        ).startsWith(version)
      )
        throw Error("Version incohérente");
      const cache = await caches.open(name);
      // An update to the worker alone must not replace the active pack in place.
      if (await cache.match("./pack.json")) return;
      try {
        for (const file of data.files) {
          const url = new URL(file.url, self.registration.scope);
          if (!url.href.startsWith(self.registration.scope))
            throw Error("Chemin inattendu");
          const response = await fetch(url, { cache: "no-cache" });
          const bytes = await response.clone().arrayBuffer();
          if (
            !response.ok ||
            bytes.byteLength !== file.bytes ||
            (await hash(bytes)) !== file.sha256
          )
            throw Error("Ressource invalide " + file.url);
          await cache.put(url, response);
        }
        await cache.put("./pack.json", manifest);
      } catch (e) {
        await caches.delete(name);
        throw e;
      }
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key !== name && key.startsWith(prefix)) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    !event.request.url.startsWith(self.registration.scope)
  )
    return;
  const url = new URL(event.request.url);
  if (url.pathname.endsWith("/")) url.pathname += "index.html";
  event.respondWith(
    caches
      .open(name)
      .then(
        async (cache) =>
          (await cache.match(url, { ignoreSearch: true })) ||
          fetch(event.request),
      ),
  );
});
