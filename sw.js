// Ne jamais activer une nouvelle version tant que le jeu précédent est ouvert.
const version = "e3a76d0a4d397c4f4aa2";
const scope = self.registration.scope,
  prefix = "erm2-alps-" + scope + "-",
  name = prefix + version;
const hash = async (b) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
const cacheName = (region) => (region ? name + "/" + region : name);
const marker = "./pack.json";
const jobs = new Map();
async function fill(region, manifest) {
  const id = cacheName(region);
  if (jobs.has(id)) return jobs.get(id);
  async function run() {
    const files = (await manifest.clone().json()).files.filter(
      (f) => (f.region || "") === region,
    );
    if (!files.length) throw Error("Région inconnue");
    const cache = await caches.open(id);
    const complete = await cache.match(marker);
    if (complete) return;
    try {
      for (const f of files) {
        const url = new URL(f.url, scope);
        if (!url.href.startsWith(scope)) throw Error("Chemin inattendu");
        const response = await fetch(url, {
          cache: "no-cache",
          redirect: "error",
        });
        const bytes = await response.clone().arrayBuffer();
        if (
          !response.ok ||
          bytes.byteLength !== f.bytes ||
          (await hash(bytes)) !== f.sha256
        )
          throw Error("Ressource invalide " + f.url);
        await cache.put(url, response);
      }
      await cache.put(marker, manifest.clone());
    } catch (e) {
      await caches.delete(id);
      throw e;
    }
  }
  const job = run().finally(() => jobs.delete(id));
  jobs.set(id, job);
  return job;
}
async function install() {
  const manifest = await fetch(marker, { cache: "no-store" });
  if (!manifest.ok) throw Error("Inventaire inaccessible");
  const data = await manifest.clone().json();
  if (
    data.version !== version ||
    !(
      await hash(new TextEncoder().encode(JSON.stringify(data.files)))
    ).startsWith(version)
  )
    throw Error("Version incohérente");
  const existing = await caches.keys();
  try {
    await fill("", manifest);
    // Les Alpes servent d'accueil. Transférer aussi les régions précédemment installées.
    for (const region of new Set(
      data.files.map((f) => f.region).filter(Boolean),
    )) {
      if (
        region === "alpes" ||
        existing.some((k) => k.startsWith(prefix) && k.endsWith("/" + region))
      )
        await fill(region, manifest);
    }
  } catch (error) {
    for (const k of await caches.keys())
      if ((k === name || k.startsWith(name + "/")) && !existing.includes(k))
        await caches.delete(k);
    throw error;
  }
}
self.addEventListener("install", (e) => e.waitUntil(install()));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(prefix) && k !== name && !k.startsWith(name + "/"))
          await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (e) => {
  if (e.data?.type !== "region" || !e.ports[0]) return;
  const port = e.ports[0];
  e.waitUntil(
    (async () => {
      try {
        const region = e.data.region;
        if (!/^[a-z0-9_-]+$/.test(region)) throw Error("Région inconnue");
        const manifest = await (await caches.open(name)).match(marker);
        await fill(region, manifest);
        port.postMessage({ ok: true, version });
      } catch (e) {
        port.postMessage({ ok: false, error: e.message });
      }
    })(),
  );
});
let directory;
async function serve(request) {
  const url = new URL(request.url);
  if (url.pathname.endsWith("/")) url.pathname += "index.html";
  const core = await caches.open(name);
  if (!directory) {
    const manifest = await core.match(marker);
    if (manifest)
      directory = new Map(
        (await manifest.clone().json()).files.map((f) => [
          new URL(f.url, scope).pathname,
          f.region,
        ]),
      );
  }
  const region = directory?.get(url.pathname);
  const cache = region ? await caches.open(cacheName(region)) : core;
  if (!region || (await cache.match(marker))) {
    const res = await cache.match(url, { ignoreSearch: true });
    if (res) return res;
  }
  return fetch(request);
}
self.addEventListener("fetch", (e) => {
  if (e.request.method === "GET" && e.request.url.startsWith(scope))
    e.respondWith(serve(e.request));
});
