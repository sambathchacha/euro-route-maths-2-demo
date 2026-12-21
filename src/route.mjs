import { traffic } from "./traffic.js";
export const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const mix = (a, b, t) => a + (b - a) * t;
export function smooth(a, b, n) {
  const u = clamp((n - a) / (b - a));
  return u * u * (3 - 2 * u);
}
export function random(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const profiles = {
  low: {
    pixels: 1,
    aa: false,
    shadow: 0,
    texture: 512,
    range: 430,
    detail: 48,
    forest: 0.5,
  },
  high: {
    pixels: 1.55,
    aa: true,
    shadow: 2048,
    texture: 1024,
    range: 660,
    detail: 88,
    forest: 0.8,
  },
  ultra: {
    pixels: 2.25,
    aa: true,
    shadow: 4096,
    texture: 1024,
    range: 900,
    detail: 145,
    forest: 1,
  },
};
import plan from "../design/pilote.json" with { type: "json" };
import network from "../design/reseau.json" with { type: "json" };
export const length = plan.metres_jouables,
  scale = plan.echelle,
  stops = plan.haltes.map((h) => h.s_m);
export const cities = plan.id
  .split("-")
  .map((code) => network.villes.find((v) => v.id === code).ville);
export const section = (s) =>
  plan.secteurs.find((x) => s >= x.de_m && s < x.a_m)?.lieu ??
  cities[+(s >= length)];
export const tunnel = (s) => s >= 6100 && s <= 7800,
  bridge = (s) => s >= 8160 && s <= 8960;
export const city = (s) => (s < 0 ? 0 : s > length ? 1 : -1);
export const edge = (s) => Math.min(s, length - s);
export const roads = [
  ["Parc", "Quai"],
  ["Boulevard", "Canal"],
];
export const names = (s, dir) =>
  dir > 0 ? roads[city(s)] : roads[city(s)]?.toReversed();
export const gates = [
  -520,
  -400,
  -80,
  0,
  ...stops,
  length,
  length + 80,
  length + 400,
  length + 520,
];
export const fork = (s) =>
  26 * smooth(0, 95, Math.min(-80 - edge(s), 400 + edge(s)));
export const bay = (s) =>
  Math.max(0, ...stops.map((v) => smooth(18, 70, Math.abs(s - v)) * -1 + 1));
export const urban = (s) => 1 - smooth(-64, 0, edge(s));
export const curb = (s) => smooth(440, 490, -edge(s));
export const centre = (s) => mix(6.55, 2.4, urban(s));
export const street = (s, branch) => branch * fork(s);
const bend = (s) =>
  smooth(0, 420, edge(s)) *
  (52 * Math.sin(s / 193 + 0.42) +
    19 * Math.sin(s / 104 + 1.5) +
    9 * Math.sin(s / 82 - 0.5));
const height = (s) =>
  8 +
  smooth(0, 550, edge(s)) *
    (14 +
      6 * Math.cos(s / 244 + 0.4) +
      24 * smooth(810, 2010, s) -
      26 * smooth(2400, 3700, s) +
      2.4 * Math.cos(s / 105 + 0.68) +
      36 * smooth(4400, 6000, s) -
      35 * smooth(9010, 10400, s));
export function frame(s, branch = 0) {
  const axis = (t) => bend(t) + street(t, branch);
  const x = axis(s),
    y = height(s),
    dx = axis(s + 0.5) - axis(s - 0.5),
    dy = height(s + 0.5) - height(s - 0.5),
    c = 1 / Math.hypot(1, dx);
  return {
    x,
    y,
    c,
    sn: dx * c,
    yaw: -Math.atan(dx),
    pitch: Math.atan(dy * c),
    point: (d, h = 0) => [x + c * d, y + h, -s + dx * c * d],
  };
}
export function pose(s, dir, branch, x) {
  let f = frame(s, branch);
  return {
    p: f.point(dir * x, 0.016),
    yaw: f.yaw + (dir < 0 ? Math.PI : 0),
    pitch: f.pitch * dir,
  };
}
export const lanes = [];
for (const dir of [1, -1])
  for (let i = 0; i < gates.length - 1; i++) {
    let a = gates[i],
      b = gates[i + 1],
      m = (a + b) / 2;
    for (let branch of fork(m) ? [-1, 1] : [0]) {
      const samples = [0];
      for (let j = 0; j < b - a; j++)
        samples.push(
          samples.at(-1) + (city(m) < 0 ? 1 : 1 / frame(a + j + 0.5, branch).c),
        );
      const from = dir > 0 ? a : b,
        to = dir > 0 ? b : a;
      lanes.push({
        id: [from, to, branch].join("/"),
        from,
        to,
        dir,
        branch,
        width: 3.6,
        max: city(m) < 0 ? 120 : 40,
        conflict: fork(m) ? to : null,
        length: samples.at(-1),
        local: (s) => {
          const t = clamp(s - a, 0, b - a),
            i = Math.floor(t),
            d = mix(samples[i], samples[i + 1] ?? samples[i], t - i);
          return dir === 1 ? d : samples.at(-1) - d;
        },
      });
    }
  }
for (const lane of lanes)
  lane.next = lanes
    .filter((l) => l.dir === lane.dir && l.from === lane.to)
    .map((l) => l.id);
export function locate(c) {
  const l =
    lanes.find(
      (l) =>
        l.dir === c.dir &&
        (!l.branch || l.branch === c.branch) &&
        (c.s - l.from) * c.dir >= 0 &&
        (l.to - c.s) * c.dir > 0,
    ) || lanes.find((l) => l.to === c.s && l.dir === c.dir);
  c.lane = l.id;
  c.local = l.local(c.s);
}
export const km = (m) => (m * scale) / 1000;
export const remaining = (c) =>
  km(clamp(c.dir === 1 ? length - c.s : c.s, 0, length));
export const order = (dir) => (dir === 1 ? stops : stops.toReversed());
export const end = (dir) => (dir === 1 ? length + 520 : -520);
export const target = (c) => order(c.dir)[c.stop] ?? end(c.dir);
export const nextName = (c) =>
  plan.haltes.find((h) => h.s_m === target(c))?.lieu ??
  "Bibliothèque de " + cities[+(c.dir > 0)];
export const fleet = {
  city: {
    name: "Citadine",
    price: 0,
    acc: 4,
    brake: 8,
    turn: 5,
    tone: 62,
    max: 34,
  },
  gt: {
    name: "Aster GT",
    price: 100,
    acc: 6.4,
    brake: 10,
    turn: 6,
    tone: 48,
    max: 46,
  },
};
export function trip(dir, auto, vehicle, creative = false) {
  const c = {
    id: crypto.randomUUID(),
    s: end(-dir),
    dir,
    auto,
    vehicle,
    creative,
    rate: 1,
    x: 6.55,
    side: 0,
    v: 0,
    signal: 0,
    branch: 1,
    choice: 0,
    assist: true,
    fuel: 100,
    meters: 0,
    time: 0,
    stop: 0,
    phase: creative ? "drive" : "activity",
    stage: 0,
    answers: [],
    traffic: [],
    view: 0,
    brake: false,
  };
  locate(c);
  return c;
}
// All movement including fast travel passes the same ordered gates.
export function move(c, to) {
  const at = target(c),
    hit = (to - at) * c.dir >= 0;
  to = hit ? at : clamp(to, -520, length + 520);
  const dist = Math.abs(to - c.s);
  c.meters += dist;
  c.fuel = Math.max(0, c.fuel - km(dist) * 0.246);
  c.s = to;
  locate(c);
  if (hit) {
    c.v = c.side = 0;
    c.x = c.stop === 2 ? 6.55 : 12.15;
    if (c.stop === 2) c.phase = "arrival";
    else {
      c.stage = ++c.stop;
      c.phase = c.creative ? "station" : "activity";
    }
  }
  return hit;
}
export function mode(c, auto) {
  c.auto = auto;
  if (!auto) c.rate = 1;
}
export function step(c, dt, input = {}) {
  if (c.phase !== "drive") return;
  for (
    let left = dt * (c.auto ? c.rate : 1);
    left > 1e-8 && c.phase === "drive";
    left -= 1 / 60
  ) {
    const t = Math.min(left, 1 / 60),
      { dir, s } = c,
      model = fleet[c.vehicle],
      dist = (target(c) - s) * dir;
    const guard = traffic(c, t);
    const local = edge(s),
      atFork =
        (local >= -455 && local <= -400 && dir * (s < 0 ? 1 : -1) > 0) ||
        (local <= -20 && local >= -80 && dir * (s < 0 ? 1 : -1) < 0);
    if (atFork && input.steer) c.choice = Math.sign(input.steer);
    if (atFork) c.branch = (c.choice || c.signal || dir) * dir;
    if (fork(s) > 0) {
      c.choice = 0;
      c.signal = 0;
    }
    const parking = 4.15 * curb(s) + 5.6 * bay(s);
    const limit = mix(Math.min(model.max, 32), 11, 1 - smooth(-30, 145, local));
    const desired = Math.min(
      guard.speed,
      limit,
      Math.sqrt(Math.max(0, dist) * 9) + 0.32,
    );
    const accel = c.auto
      ? clamp((desired - c.v) * 3, -model.brake, model.acc)
      : input.reverse && c.v <= 0
        ? -2
        : input.power > 0
          ? model.acc
          : input.power < 0
            ? -model.brake * Math.sign(c.v)
            : -0.25 * Math.sign(c.v);
    const old = c.v;
    c.v = clamp(c.v + accel * t, input.reverse && old <= 0 ? -4 : 0, limit);
    if (!c.auto && old < 0 && !input.power && !input.reverse)
      c.v = Math.min(0, old + model.brake * t);
    c.brake = old > c.v;
    const goal = (c.passing ? 2.95 : centre(s)) + parking;
    const steer = c.auto ? 0 : input.steer || 0;
    const drift =
      steer && !atFork
        ? steer * model.turn
        : c.auto || c.assist || parking || urban(s)
          ? ((!urban(s) && !parking && !c.auto && c.x < 4.75 ? 2.95 : goal) -
              c.x) *
            4
          : 0;
    c.side = mix(
      c.side,
      clamp(drift, -Math.abs(c.v) * 0.7, Math.abs(c.v) * 0.7),
      1 - Math.exp(-10 * t),
    );
    const proposed = clamp(
      c.x + c.side * t,
      1.79,
      7.72 - 4 * urban(s) + parking,
    );
    if (guard.safe(proposed, s)) c.x = proposed;
    else c.side = 0;
    c.time += t;
    const next = s + dir * c.v * t * (city(s) < 0 ? 1 : frame(s, c.branch).c);
    if (guard.safe(c.x, next)) move(c, next);
    else {
      c.v = 0;
      c.brake = true;
    }
    if (!c.fuel) {
      c.v = 0;
      if (c.phase === "drive") c.phase = "reserve";
    }
  }
}
