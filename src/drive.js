import {
  step,
  mode,
  centre,
  edge,
  names,
  target,
  nextName,
  remaining,
  city,
  fork,
  locate,
  section,
  curb,
  bay,
} from "./route.mjs";
import { sceneFor } from "./render.js";
const keys = new Set(),
  pointers = new Map();
export function clear() {
  keys.clear();
  pointers.clear();
}
export function input() {
  const down = (...args) =>
    +args.some((key) => keys.has(key) || [...pointers.values()].includes(key));
  return {
    steer: down("ArrowRight", "KeyD") - down("ArrowLeft", "KeyA", "KeyQ"),
    power: down("ArrowUp", "KeyW", "KeyZ") - down("ArrowDown", "KeyS"),
    reverse: down("KeyB"),
  };
}
export function controls(action, isActive) {
  const shortcuts = {
    KeyC: "cam",
    KeyR: "safe",
    KeyH: "hide",
    Space: "pause",
    Escape: "pause",
    KeyP: "pause",
    KeyE: "right",
    KeyF: "left",
    Digit1: "profile:low",
    Digit2: "profile:high",
    Digit3: "profile:ultra",
  };
  addEventListener("keydown", (e) => {
    if (!isActive() || ["INPUT", "SELECT"].includes(e.target.tagName)) return;
    if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    if (!e.repeat && shortcuts[e.code]) action(shortcuts[e.code]);
    if (isActive()) keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("pointerdown", (e) => {
    let button = e.target.closest("[data-key]");
    if (!button || !isActive()) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, button.dataset.key);
  });
  for (let t of ["pointerup", "pointercancel", "lostpointercapture"])
    addEventListener(t, (e) => pointers.delete(e.pointerId));
}
export function safe(c) {
  c.v = c.side = 0;
  c.x = centre(c.s) + curb(c.s) * 4.15 + bay(c.s) * 5.6;
  c.traffic = c.traffic.filter((a) => Math.abs(a.s - c.s) > 18);
  c.passing = false;
  c.fuel = Math.max(24, c.fuel);
  if (c.phase === "reserve") c.phase = "drive";
  locate(c);
}
export function guidance(c) {
  const u = -edge(c.s),
    depart = c.dir * (c.s < 7000 ? 1 : -1) > 0;
  const distance = (target(c) - c.s) * c.dir;
  let label = nextName(c),
    hint = section(c.s);
  if (u >= 0 && u <= (depart ? 520 : 400)) {
    if (depart ? u >= 400 : u <= 80) {
      const [a, b] = names(c.s, c.dir);
      label = "← " + a + " · " + b + " →";
      hint =
        "Bifurcation dans " +
        Math.max(0, Math.round(depart ? u - 400 : 80 - u)) +
        " m";
    } else if (fork(c.s) > 0) hint = names(c.s, c.dir)[+(c.branch * c.dir > 0)];
  }
  if (distance < 100) hint = "Stationnement à droite";
  return {
    label,
    hint,
    distance: Math.round(distance) + " m",
    remaining: remaining(c).toFixed(1) + " km",
  };
}
let token = 0,
  scene;
export function closeView() {
  ++token;
  scene?.dispose();
  scene = null;
}
export async function showView(car, prefs, avatar, showcase = false) {
  const current = ++token;
  const canvas = document.createElement("canvas");
  const built = await sceneFor(car, prefs, canvas, avatar);
  if (token !== current) {
    built.dispose();
    return false;
  }
  try {
    built.draw(showcase);
  } catch (e) {
    built.dispose();
    throw e;
  }
  scene?.dispose();
  scene = built;
  document.getElementById("stage").replaceChildren(canvas);
  return true;
}
export function render(showcase = false) {
  return scene?.draw(showcase);
}
export function resize(showcase = false) {
  scene?.resize();
  render(showcase);
}
export function probe() {
  return scene?.stats();
}
export function sync() {
  scene?.sync();
}
