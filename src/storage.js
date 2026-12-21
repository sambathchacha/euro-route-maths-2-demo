import { fresh } from "./mission.js";
import { lanes } from "./route.mjs";
import { P } from "./learning.js";
const key = "local-1";
let connection;
export function valid(d) {
  try {
    if (
      d.version !== 1 ||
      !Number.isSafeInteger(d.rev) ||
      !["adventure", "creative"].includes(d.mode) ||
      !Array.isArray(d.owned) ||
      !d.owned.includes("city") ||
      !d.owned.includes(d.vehicle) ||
      !["city", "gt"].includes(d.vehicle) ||
      !["city", "gt"].includes(d.freeCar) ||
      !["low", "high", "ultra"].includes(d.prefs.quality) ||
      !["CP", "CE1"].every(
        (g) =>
          Array.isArray(d.school.literacy[g].lecture) &&
          Array.isArray(d.school.literacy[g].comprehension),
      ) ||
      !["CP", "CE1"].includes(d.school.math) ||
      !["CP", "CE1"].includes(d.school.reading) ||
      !["skin", "hair", "shirt"].every((k) =>
        /^#[0-9a-f]{6}$/i.test(d.avatar[k]),
      ) ||
      !Number.isSafeInteger(d.credits) ||
      d.credits < 0 ||
      !d.prefs ||
      !d.receipts ||
      !Array.isArray(d.cards)
    )
      return false;
    for (let sk of [d.school.ce, d.school.cp])
      if (P.inspect(sk).status !== "ok") return false;
    for (let c of [d.adventure, d.creative])
      if (c) {
        const l = lanes.find((x) => x.id === c.lane);
        if (
          !l ||
          l.dir !== c.dir ||
          !Number.isFinite(c.s) ||
          c.s < -520 ||
          c.s > 14520 ||
          !["city", "gt"].includes(c.vehicle) ||
          ![1, 2, 5, 10].includes(c.rate) ||
          ![0, 1, 2].includes(c.stop) ||
          ![-1, 1].includes(c.branch) ||
          !Array.isArray(c.answers) ||
          ![c.x, c.v, c.fuel, c.side, c.time, c.meters].every(
            Number.isFinite,
          ) ||
          !Array.isArray(c.traffic) ||
          ![
            "drive",
            "activity",
            "station",
            "done",
            "arrival",
            "card",
            "reserve",
          ].includes(c.phase)
        )
          return false;
        if (
          ["activity", "done"].includes(c.phase) &&
          (!c.q?.enonce || typeof c.q.reponse !== "string" || !c.q.id)
        )
          return false;
      }
    return true;
  } catch {
    return false;
  }
}
export async function connect() {
  connection = await new Promise((ok, no) => {
    const req = indexedDB.open("erm2-v1", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("profiles");
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
  return read();
}
function transact(fn) {
  return new Promise((ok, no) => {
    const tx = connection.transaction("profiles", "readwrite"),
      store = tx.objectStore("profiles");
    let result, reason;
    const req = store.get(key);
    req.onsuccess = () => {
      try {
        result = fn(req.result, store);
      } catch (e) {
        reason = e;
        tx.abort();
      }
    };
    tx.oncomplete = () => ok(result);
    tx.onabort = () => no(reason || tx.error);
  });
}
function read() {
  return transact((d, store) => {
    if (d === undefined) {
      let data = fresh();
      data.prefs.quality = matchMedia("(pointer:coarse)").matches
        ? "low"
        : "high";
      store.put(data, key);
      return data;
    }
    if (valid(d)) return d;
    store.put(d, "backup-" + crypto.randomUUID());
    return null;
  });
}
export function recover() {
  return transact((old, store) => {
    if (valid(old)) return old;
    store.put(old, "backup-" + crypto.randomUUID());
    const data = fresh();
    store.put(data, key);
    return data;
  });
}
let pending = Promise.resolve();
export function save(d) {
  const data = structuredClone(d);
  pending = pending
    .then(() =>
      transact((prev, store) => {
        if (!prev || prev.rev !== d.rev || prev.version !== 1)
          throw Error("Conflit de sauvegarde");
        data.rev = prev.rev + 1;
        store.put(data, key);
        return data.rev;
      }),
    )
    .then((rev) => {
      d.rev = rev;
    });
  return pending;
}
