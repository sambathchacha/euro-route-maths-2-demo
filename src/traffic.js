// Cars use the same increasing world coordinate in both directions. Lane
// changes reserve both lanes until the lateral overlap has cleared.
import { centre, clamp, edge, fork, mix, urban, frame } from "./route.mjs";
function populate(c) {
  if (c.refill > c.time) return;
  c.refill = c.time + 0.7;
  const visible = (c.traffic = c.traffic.filter(
    (a) => Math.abs(a.s - c.s) < 660,
  ));
  for (let dir of [1, -1]) {
    let front = visible
      .filter((a) => a.dir === dir)
      .reduce((max, a) => Math.max(max, (a.s - c.s) * dir), -Infinity);
    if (!Number.isFinite(front)) front = dir === c.dir ? 45 : -360;
    while (front < 490) {
      let i = (c.spawn = (c.spawn || 0) + 1);
      front += 117 + ((i * 37) % 86);
      let s = c.s + front * dir;
      if (s < -570 || s > 14570) continue;
      visible.push({
        s,
        dir,
        // Reserve crossing turns for the player. Through traffic uses the right arm,
        // so any oncoming vehicle either diverges or shares a two-way street.
        branch: dir,
        x: centre(s),
        model: (i * 5) % 6,
        v: 9,
        cruise: 18 + ((i * 11) % 10),
        left: false,
      });
    }
  }
}
export function traffic(c, dt) {
  populate(c);
  const drivers = [c, ...c.traffic];
  const nearby = (a, b) => a !== b && a.dir === b.dir;
  const ahead = (a, x) =>
    drivers.reduce((d, b) => {
      const dz = (b.s - a.s) * a.dir;
      if (!nearby(a, b) || dz <= 0 || Math.abs(x - b.x) > 2.24) return d;
      return Math.min(d, dz);
    }, Infinity);
  for (let a of c.traffic) {
    const city = urban(a.s),
      gap = ahead(a, a.x);
    const cruise = mix(a.cruise, 8, clamp(1 - edge(a.s) / 170));
    a.v = clamp(
      a.v + dt * 2,
      0,
      Math.min(cruise, Math.max(0, (gap - 8) * 0.72)),
    );
    const clear = drivers.every(
      (b) => !nearby(a, b) || Math.abs(b.s - a.s) > 38 || b.x > 5,
    );
    if (edge(a.s) > 235 && gap < 48 && clear) a.left = true;
    if (
      a.left &&
      (edge(a.s) < 175 ||
        drivers.every(
          (b) => !nearby(a, b) || Math.abs(a.s - b.s) > 54 || b.x < 4.2,
        ))
    )
      a.left = false;
    let to = a.left && !city ? 2.95 : centre(a.s);
    const x = a.x + clamp(to - a.x, -2.8 * dt, 2.8 * dt);
    if (
      ahead(a, x) > 8 &&
      drivers.every(
        (b) =>
          !nearby(a, b) || Math.abs(b.s - a.s) > 8 || Math.abs(x - b.x) > 2.24,
      )
    )
      a.x = x;
    a.s += a.v * dt * a.dir * (city ? frame(a.s, a.branch).c : 1);
  }
  let gap = ahead(c, c.x);
  if (c.auto && edge(c.s) > 200) {
    if (
      !c.passing &&
      gap < 62 &&
      drivers.every((b) => !nearby(c, b) || b.x > 5 || Math.abs(b.s - c.s) > 46)
    )
      c.passing = true;
    if (
      c.passing &&
      drivers.every(
        (b) => !nearby(c, b) || b.x < 4.1 || Math.abs(b.s - c.s) > 42,
      )
    )
      c.passing = false;
  } else c.passing = false;
  return {
    speed: Math.max(0, (gap - 8) * 0.9),
    safe: (x, s) =>
      drivers.every(
        (b) =>
          !nearby(c, b) || Math.abs(b.s - s) > 7 || Math.abs(x - b.x) > 2.24,
      ),
  };
}
