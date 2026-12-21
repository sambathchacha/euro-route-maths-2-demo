import { trip, move, target, step, fleet } from "./route.mjs";
import { newSchool, record, answer, question } from "./learning.js";
export const fresh = () => ({
  version: 1,
  school: newSchool(),
  pack: "ZRH-MIL",
  avatar: { skin: "#c68861", hair: "#321e1c", shirt: "#fe6f37", long: false },
  rev: 0,
  mode: "adventure",
  adventure: null,
  creative: null,
  owned: ["city"],
  credits: 0,
  cards: [],
  receipts: {},
  vehicle: "city",
  freeCar: "gt",
  prefs: {
    quality: "low",
    music: false,
    engine: true,
    radio: 0.25,
    rain: false,
    sound: true,
    voice: true,
  },
});
export const active = (d) => d[d.mode];
export function begin(d, dir, auto) {
  const free = d.mode === "creative";
  d[d.mode] = trip(dir, auto, free ? d.freeCar : d.vehicle, free);
  if (free) d.creative.phase = "station";
  ask(d);
}
export function ask(d) {
  const c = active(d);
  if (c.phase === "activity" && !c.q) question(d, c);
}
export function proceed(d) {
  let c = active(d);
  if (["done", "station"].includes(c.phase)) {
    c.phase = "drive";
    c.q = null;
    c.fuel = 100;
    return;
  }
  if (c.phase === "arrival" && !d.receipts[c.id]) {
    if (!c.creative) {
      d.receipts[c.id] = "delivered";
      d.credits += 100;
      const city = c.dir > 0 ? "MIL" : "ZRH";
      if (!d.cards.includes(city)) d.cards.push(city);
    }
    c.phase = "card";
  }
}
export function advance(d, dt, input, skip = false) {
  const c = active(d);
  if (c.phase !== "drive") return;
  if (skip) {
    c.traffic = [];
    c.refill = 0;
    move(c, target(c));
  } else step(c, dt, input);
  ask(d);
}
export function respond(d, str) {
  let c = active(d),
    q = c.q;
  if (c.phase !== "activity" || !q || d.receipts[q.id]) return;
  if (!answer(q, str)) return;
  if (!c.creative) record(d.school, q);
  q.input = str;
  if (!c.creative) d.receipts[q.id] = "ok";
  c.answers.push(q);
  c.phase = "done";
}
export function buy(d, id) {
  if (d.mode === "creative") {
    d.freeCar = id;
    return;
  }
  if (!d.owned.includes(id) && d.credits >= fleet[id].price) {
    d.credits -= fleet[id].price;
    d.owned.push(id);
    d.receipts["buy-" + id] = true;
  }
  if (d.owned.includes(id)) d.vehicle = id;
}
