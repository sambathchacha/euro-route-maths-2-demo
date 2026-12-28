// Mise à jour du jeu et mode hors connexion.
// 1. Une nouvelle version se télécharge en entier à côté de l'ancienne, avec contrôle d'empreinte. Un échec ne laisse rien.
// 2. Une page récente choisit elle-même le moment de l'appliquer (message « activer »), jamais pendant un trajet ou un exercice.
// 3. Les pages d'avant (pilote, bêtas 1.0 et 1.1) ne savent pas le faire. Le nouveau service worker, une fois complet,
//    attend que personne n'y joue, prend la main et remplace la page aussitôt. Pas plus tôt : une ancienne page ne sait
//    parler qu'à l'ancien service worker, et ne pourrait plus lancer un trajet.
// 4. Une page ouverte garde ses propres fichiers jusqu'au bout.
const version = "31d36714960860e04ee5";
const scope = self.registration.scope,
  prefix = "erm2-alps-" + scope + "-",
  name = prefix + version;
const marker = "./pack.json",
  suivi = "./suivi.json"; // pages encore ouvertes sur une version précédente
const hash = async (b) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
const cacheName = (region) => (region ? name + "/" + region : name);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const jobs = new Map();

/** Versions complètes déjà sur l'appareil, de la plus ancienne à la plus récente. */
async function installed() {
  const out = [];
  for (const id of await caches.keys()) {
    if (!id.startsWith(prefix)) continue;
    const pack = await (await caches.open(id)).match(marker);
    if (pack) out.push({ id, core: id.slice(prefix.length).split("/")[0], pack: await pack.clone().json() });
  }
  return out;
}
/** Fichiers identiques d'une version à l'autre : repris sur place, sans nouveau téléchargement. */
async function known() {
  const map = new Map();
  for (const { id, core, pack } of await installed()) if (core !== version) for (const f of pack.files) if (!map.has(f.sha256)) map.set(f.sha256, [id, f.url]);
  return map;
}
async function fill(region, manifest) {
  const id = cacheName(region);
  if (jobs.has(id)) return jobs.get(id);
  async function run() {
    const files = (await manifest.clone().json()).files.filter(
      (f) => (f.region || "") === region,
    );
    if (!files.length) throw Error("Région inconnue");
    const cache = await caches.open(id);
    if (await cache.match(marker)) return;
    const local = await known(),
      list = files.slice();
    const right = async (res, f) => {
      const bytes = await res.clone().arrayBuffer();
      return bytes.byteLength === f.bytes && (await hash(bytes)) === f.sha256;
    };
    async function bring(f) {
      const url = new URL(f.url, scope);
      if (!url.href.startsWith(scope)) throw Error("Chemin inattendu");
      // Téléchargement repris là où le navigateur l'avait arrêté
      const deja = await cache.match(url);
      if (deja && (await right(deja, f))) return;
      const [from, path] = local.get(f.sha256) || [];
      const kept = from && (await (await caches.open(from)).match(new URL(path, scope)));
      if (kept && (await right(kept, f))) return cache.put(url, kept);
      const response = await fetch(url, { cache: "no-cache", redirect: "error" });
      if (!response.ok || !(await right(response, f)))
        throw Error("Ressource invalide " + f.url);
      await cache.put(url, response);
    }
    try {
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          for (let f; (f = list.shift()); ) await bring(f);
        }),
      );
      await cache.put(marker, manifest.clone());
    } catch (e) {
      list.length = 0;
      await caches.delete(id);
      throw e;
    }
  }
  const job = run().finally(() => jobs.delete(id));
  jobs.set(id, job);
  return job;
}
async function install() {
  const debut = Date.now(),
    before = (await installed()).filter((k) => k.core !== version),
    // La version en service est la plus ancienne des versions gardées : les autres attendaient derrière elle
    active = before[0];
  // Une page récente décidera du moment. Une page d'avant ne le peut pas : sans cela elle resterait pour toujours.
  if (!active || active.pack.maj) {
    await telecharger(before);
    return noter({}, { avant: active?.core || null });
  }
  // Le navigateur arrête une installation au bout de cinq minutes : renoncer un peu avant, sans rien perdre du téléchargement
  const vues = {},
    veille = { fin: debut + 270000, pret: false },
    feu = guetter(fenetres, vues, veille).catch(() => null);
  try {
    await telecharger(before);
  } catch (error) {
    veille.fin = 0;
    throw error;
  }
  veille.pret = true;
  if (!(await feu)) throw Error("Une partie est en cours : la prochaine ouverture réessaiera");
  await noter({}, { avant: active.core, vues, calme: await partie() });
  await self.skipWaiting();
  pousser();
}
/**
 * Chrome attend que l'ancien service worker soit au repos : trente secondes environ s'il vient de répondre à une page.
 * Une seule relance abrège l'attente. Lui écrire la prolongerait. L'ancienne page reste jouable pendant ce temps.
 */
async function pousser() {
  await wait(3000);
  if (self.registration.waiting) await self.skipWaiting();
}
async function telecharger(before) {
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
  try {
    await fill("", manifest);
    // Les Alpes servent d'accueil. Transférer aussi les régions précédemment installées.
    for (const region of new Set(data.files.map((f) => f.region).filter(Boolean)))
      if (region === "alpes" || before.some((k) => k.id.endsWith("/" + region)))
        await fill(region, manifest);
  } catch (error) {
    for (const k of await caches.keys())
      if (k === name || k.startsWith(name + "/")) await caches.delete(k);
    throw error;
  }
}

// --- Pages ouvertes : chacune garde la version avec laquelle elle a démarré ---
let journal;
/** Un seul journal en mémoire, même pour deux lectures simultanées au réveil du service worker. */
const lire = () =>
  (journal ||= (async () => {
    const res = await (await caches.open(name)).match(suivi);
    return res ? await res.json() : { pages: {} };
  })());
async function noter(pages, plus) {
  const j = await lire();
  Object.assign(j.pages, pages);
  Object.assign(j, plus);
  await (await caches.open(name)).put(suivi, new Response(JSON.stringify(j)));
}
const fenetres = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });
/**
 * Version avec laquelle cette page a démarré, si ce n'est pas celle-ci. Pendant une relève, toute fenêtre que ce service
 * worker n'a pas servie lui-même est ancienne, y compris celle qui s'ouvrait à cet instant.
 */
async function origine(id, page) {
  const j = await lire();
  if (!j.avant || !id || j.siennes?.[id]) return null;
  if (j.pages[id]) return j.pages[id];
  page ||= await self.clients.get(id);
  if (page?.type !== "window") return null;
  await noter({ [id]: j.avant });
  return j.avant;
}
/** Pages ouvertes qui viennent d'une version précédente. */
async function anciennes() {
  const out = [];
  for (const c of await fenetres()) if (await origine(c.id, c)) out.push(c);
  return out;
}
/** Efface les versions qu'aucune page n'utilise plus. */
async function ranger() {
  const j = await lire();
  if (!j.avant) return effacer(new Set([version]));
  const vieilles = await anciennes(),
    live = new Set((await self.clients.matchAll({ includeUncontrolled: true })).map((c) => c.id));
  for (const id of Object.keys(j.pages)) if (!live.has(id)) delete j.pages[id];
  // Plus aucune ancienne page : la relève est finie
  await noter({}, vieilles.length ? {} : { avant: null, siennes: {}, vues: {} });
  await effacer(new Set([version, ...Object.values(j.pages)]));
}
async function effacer(garder) {
  // Une version plus récente se prépare peut-être : la laisser faire, elle rangera à son tour
  if (self.registration.waiting || self.registration.installing) return;
  for (const k of await caches.keys())
    if (k.startsWith(prefix) && !garder.has(k.slice(prefix.length).split("/")[0])) await caches.delete(k);
}
self.addEventListener("install", (e) => e.waitUntil(install()));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      await anciennes();
      await self.clients.claim();
      // Un message à soi-même : relève et rangement continuent sans retenir l'activation
      self.registration.active?.postMessage({ type: "relever" });
    })(),
  ),
);

// --- Relève des anciennes pages, qui ne savent pas se mettre à jour ---
/** Partie enregistrée, lue sans jamais créer ni modifier la base. */
function partie() {
  return new Promise((ok) => {
    if (!self.indexedDB) return ok(null);
    const req = self.indexedDB.open("erm2-v1");
    req.onupgradeneeded = () => req.transaction.abort(); // base absente : ne pas la créer
    req.onerror = req.onblocked = () => ok(null);
    req.onsuccess = () => {
      const db = req.result,
        done = (v) => (db.close(), ok(v));
      try {
        const s = db.transaction("profiles").objectStore("profiles"),
          lu = ["local-1", "local-2"].map((k) => s.get(k));
        lu[0].transaction.oncomplete = () =>
          done(lu.map(({ result: d }) => (d ? { rev: d.rev, phase: d[d.mode]?.phase || "" } : null)));
        lu[0].transaction.onabort = () => done(null);
      } catch {
        done(null);
      }
    };
  });
}
/**
 * Vrai si remplacer cette ancienne page n'interrompt personne : partie `a`, puis `b` trois secondes plus tard.
 * `depart` : la partie quand la page est apparue. `neuve` : la page est apparue sous nos yeux, donc à l'accueil.
 */
function libre(page, a, b, depart, neuve = false) {
  if (!b) return true;
  const cachee = page.visibilityState === "hidden"; // en arrière-plan, le jeu s'est déjà mis en pause et enregistré
  return b.every((d, i) => {
    if (!d) return true;
    if (a?.[i]?.rev !== d.rev) return false; // la partie s'enregistre : quelqu'un joue
    if (cachee || ["", "card"].includes(d.phase)) return true;
    // Trajet laissé une autre fois : l'ancienne page n'a pas quitté l'accueil. Un exercice visible n'est jamais remplacé.
    return depart?.[i]?.rev === d.rev && (d.phase === "drive" || neuve || (i === 0 && Boolean(b[1])));
  });
}
const CALME = 3;
/**
 * Regarde ces pages chaque seconde jusqu'à ce que personne n'y joue. Rend les pages libres, ou null si le temps est écoulé.
 * Plus de page : [], après trois secondes aussi, car une page en train de s'ouvrir n'est pas encore visible d'ici, et
 * l'ancien service worker arrêté à cet instant la laisserait finir sur le réseau, avec des fichiers de deux versions.
 * `une` : une seule page libre suffit, et l'absence de page termine aussitôt.
 */
async function guetter(pages, vues, veille, une = false) {
  const passe = [];
  let vide = 0;
  for (let tour = 0; ; tour++) {
    const p = await partie(),
      ici = await pages();
    passe.push(p);
    if (passe.length > CALME + 1) passe.shift();
    for (const c of ici) (vues[c.id] ||= { depart: p, neuve: tour > 0, n: 0 }).n++;
    vide = ici.length ? 0 : vide + 1;
    if (veille.pret && (ici.length || une || vide > CALME)) {
      const ok = ici.filter((c) => {
        const v = vues[c.id];
        return passe.length > CALME && v.n > CALME && libre(c, passe[0], p, v.depart, v.neuve);
      });
      if (ok.length === ici.length || (une && ok.length)) return ok;
    }
    if (Date.now() > veille.fin) return null;
    await wait(1000);
  }
}
let releve = null;
const relayer = () =>
  (releve ||= (async () => {
    const { calme, vues = {} } = await lire(),
      remplacer = async (list) => {
        for (const c of list) await c.navigate(c.url).catch(() => {});
      };
    // Le feu vert vient d'être donné et la partie n'a pas bougé : remplacer sans attendre
    if (calme !== undefined && JSON.stringify(await partie()) === JSON.stringify(calme)) await remplacer(await anciennes());
    // Puis les pages manquées, ouvertes à l'instant de la relève. Quatre minutes au plus : l'ouverture suivante est de toute façon la bonne
    await wait(CALME * 1000);
    const veille = { fin: Date.now() + 240000, pret: true };
    for (let list; Date.now() < veille.fin && (list = await guetter(anciennes, vues, veille, true))?.length; ) await remplacer(list);
  })()
    .catch(() => {})
    .finally(async () => {
      releve = null;
      await ranger().catch(() => {});
    }));

self.addEventListener("message", (e) => {
  const port = e.ports[0];
  if (e.data?.type === "activer") return e.waitUntil(self.skipWaiting());
  if (e.data?.type === "relever") return e.waitUntil(relayer());
  if (e.data?.type === "version") return port?.postMessage({ version });
  if (e.data?.type !== "region" || !port) return;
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
const directories = new Map();
async function serve(request, own) {
  const url = new URL(request.url);
  if (url.pathname.endsWith("/")) url.pathname += "index.html";
  const base = prefix + own,
    core = await caches.open(base);
  let directory = directories.get(own);
  if (!directory) {
    const manifest = await core.match(marker);
    if (manifest)
      directories.set(
        own,
        (directory = new Map(
          (await manifest.clone().json()).files.map((f) => [
            new URL(f.url, scope).pathname,
            f.region,
          ]),
        )),
      );
  }
  const region = directory?.get(url.pathname);
  const cache = region ? await caches.open(base + "/" + region) : core;
  if (!region || (await cache.match(marker))) {
    const res = await cache.match(url, { ignoreSearch: true });
    if (res) return res;
  }
  return fetch(request);
}
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(scope)) return;
  // Une ouverture de page prend toujours la version en service ; une page déjà ouverte garde la sienne
  if (e.request.mode === "navigate") {
    e.respondWith(
      lire().then((j) => {
        // Le même onglet, rechargé, n'est plus une ancienne page
        const id = e.resultingClientId;
        delete j.pages[id];
        if (j.avant && id) {
          (j.siennes ||= {})[id] = 1;
          // Relève inachevée la dernière fois : la terminer, anciens fichiers compris
          e.waitUntil(noter({}).then(relayer));
        }
        return serve(e.request, version);
      }),
    );
    return;
  }
  e.respondWith(
    origine(e.clientId).then((own) => {
      if (own) e.waitUntil(relayer());
      return serve(e.request, own || version);
    }),
  );
});
