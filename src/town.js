import * as T from "./vendor/three.module.min.js";
import { grid, mesh, pbr, canvas, batch, paint, instances } from "./mesh.js";
import {
  frame,
  random,
  roads,
  curb,
  fork,
  urban,
  edge,
  smooth,
  mix,
  length,
} from "./route.mjs";
function panel(text, color = "#164450", book = false) {
  const map = canvas(768, 144, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 768, 144);
    c.strokeStyle = "#e7ffed";
    c.lineWidth = 5;
    c.strokeRect(7, 7, 754, 130);
    c.fillStyle = "white";
    c.font = "bold 59px Arial";
    c.textAlign = "center";
    if (text.startsWith("↖")) {
      c.fillText(text.slice(1, -1), 384, 92, 563);
      for (let sign of [-1, 1]) {
        c.save();
        c.translate(384 + sign * 317, 72);
        c.rotate(sign * 0.68);
        c.lineWidth = 12;
        c.beginPath();
        c.moveTo(0, 37);
        c.lineTo(0, -29);
        c.moveTo(-26, -6);
        c.lineTo(0, -32);
        c.lineTo(26, -6);
        c.stroke();
        c.restore();
      }
    } else c.fillText(text, book ? 452 : 384, 92, book ? 563 : 710);
    if (book) {
      for (let side of [-1, 1]) {
        c.beginPath();
        c.moveTo(90, 47);
        c.lineTo(90 + side * 48, 34);
        c.lineTo(90 + side * 48, 99);
        c.lineTo(90, 110);
        c.closePath();
        c.fill();
      }
      c.fillStyle = color;
      c.fillRect(88, 45, 5, 70);
    }
  });
  return paint(0xffffff, { map });
}
export function station(root, s, dir) {
  const { box, finish } = batch(root),
    f = frame(s),
    cyan = pbr(0x0b8890),
    light = paint(0xffedb2),
    wall = pbr(0xffefd4);
  for (let side of [-1, 1]) {
    const at = (d, h) => f.point(d * side, h);
    box(cyan, 7, 0.6, 19, ...at(17.6, 5.1), f.yaw);
    box(light, 7.1, 0.1, 19.1, ...at(17.6, 4.85), f.yaw);
    box(wall, 4.8, 14, 22, ...at(18.9, -4.76), f.yaw);
    for (let j of [-7, 0, 7]) {
      let a = frame(s + j);
      box(wall, 0.45, 5, 0.45, ...a.point(side * 16.95, 2.4), a.yaw);
      box(cyan, 0.91, 1.8, 0.91, ...a.point(side * 16.45, 0.9), a.yaw);
    }
    if (side === dir)
      box(
        panel("AIRE   •   CARBURANT"),
        6.71,
        1.27,
        0.1,
        ...frame(s - dir * 10).point(17.3 * side, 5),
        f.yaw + (dir < 0 ? Math.PI : 0),
      );
  }
  finish();
}
function facade(milan, seed) {
  const m = canvas(512, 512, (c) => {
    c.fillStyle = (
      milan
        ? ["#d59a65", "#edc097", "#e3ad75"]
        : ["#eddfc7", "#c5c6bb", "#ebc19e"]
    )[seed % 3];
    c.fillRect(0, 0, 512, 512);
    const glass = c.createLinearGradient(0, 32, 0, 450);
    glass.addColorStop(0, "#1c2a38");
    glass.addColorStop(0.6, "#637080");
    glass.addColorStop(1, "#243646");
    for (let j = 0; j < 4; j++) {
      const y = 13 + 122 * j;
      c.fillStyle = "#160b2030";
      c.fillRect(0, y, 512, 9);
      c.fillStyle = "#fff4da";
      c.fillRect(0, y - 3, 512, 4);
      for (let i = 0; i < 5; i++) {
        let x = i * 102 + 29;
        c.fillStyle = milan ? "#f7d8ac" : "#385858";
        c.fillRect(x - 11, y + 20, 70, 76);
        c.fillStyle = "#fff1d2";
        c.fillRect(x - 3, y + 17, 54, 79);
        c.fillStyle = (i + seed + j * 4) % 9 === 0 ? "#ffd998" : glass;
        c.fillRect(x, y + 21, 48, 72);
        c.fillStyle = "#ddc8ac";
        c.fillRect(x + 23, y + 21, 3, 73);
        c.fillRect(x, y + 42, 48, 3);
        c.fillStyle = "#47333377";
        c.fillRect(x - 9, y + 96, 66, 8);
        c.fillStyle = "#f8e6d0";
        c.fillRect(x - 8, y + 93, 64, 5);
      }
    }
  });
  return pbr(0xffffff, 0.07, 0.63, { map: m });
}
function tram(root, milan, side, s) {
  const obj = new T.Group();
  root.add(obj);
  const { box, finish } = batch(obj);
  const dark = pbr(0x1b2c40, 0.32, 0.2),
    light = pbr(0xfaf1d5),
    ink = pbr(milan ? 0xf9aa1b : 0x0472b9),
    lamp = paint(0xffffb0);
  box(dark, 2.45, 0.48, 18, 0, 0.4, 0);
  box(ink, 2.63, 1.2, 18.3, 0, 1.13, 0);
  box(dark, 2.56, 1.49, 18.23, 0, 2.44, 0);
  box(light, 2.64, 0.34, 18.35, 0, 3.31, 0);
  box(light, 2.6, 0.12, 18.34, 0, 1.65, 0);
  for (let i = -9; i <= 9; i += 1.5)
    box(milan ? ink : light, 2.65, 1.49, 0.128, 0, 2.44, i);
  for (let d of [-1, 1]) {
    for (let sign of [-1, 1])
      box(lamp, 0.3, 0.19, 0.12, d * 0.91, 1.16, sign * 9.17);
    box(dark, 0.105, 1.58, 0.1, d * 0.56, 4.13, 0, 0, 0, d * 0.64);
  }
  box(dark, 1.3, 0.09, 0.19, 0, 4.78, 0);
  finish();
  const f = frame(s, side);
  obj.position.set(...f.point(12.45 * side, 0.02));
  obj.rotation.y = f.yaw;
}
export function town(scene, start, size, assets, opt, road, dir) {
  const milan = start >= length,
    sign = milan ? 1 : -1,
    origin = milan ? length : 0;
  const root = new T.Group();
  scene.add(root);
  const r = random(347 + start),
    { box, finish } = batch(root);
  const cream = pbr(0xf2ddba),
    shale = pbr(0x475465, 0.34, 0.38),
    glass = pbr(0x233d52, 0.5, 0.18),
    tile = pbr(milan ? 0xa64e38 : 0x604e4a),
    walk = pbr(0xe4ddc9, 0, 0.82, { map: assets.concrete }),
    green = pbr(0x749553),
    stripe = paint(0xfff2d5),
    gold = paint(0xffc460),
    teal = pbr(0x0c706b);
  const at = (s, d, y = 0) => frame(s).point(d, y);
  const width = (s) => mix(10.56, 5.43, urban(s)) + 3.3 * curb(s);
  function strip(mat, left, right, h = 0, n = 2) {
    const g = grid(n, 80, (i, j) => {
      let s = start + (size * j) / 80,
        d = mix(left(s), right(s), i / n);
      return [at(s, d, h), [d / 5, s / 5]];
    });
    mesh(root, g, mat, false);
  }
  strip(
    road,
    (s) => -width(s) - fork(s),
    (s) => width(s) + fork(s),
    0,
    16,
  );
  strip(
    green,
    (s) => -Math.max(0, fork(s) - width(s)),
    (s) => Math.max(0, fork(s) - width(s)),
    0.027,
  );
  // Waterfront, tram reservation and curb are outside the entire swept street.
  for (let side of [-1, 1]) {
    const offset = (s, d) => side * (fork(s) + d);
    function verge(m, inner, outer, h) {
      strip(
        m,
        (s) => offset(s, side === 1 ? inner(s) : outer(s)),
        (s) => offset(s, side === 1 ? outer(s) : inner(s)),
        h,
      );
    }
    verge(walk, width, () => 15.3, 0.105);
    verge(cream, width, (s) => width(s) + 0.21, 0.143);
    verge(
      shale,
      () => 15.28,
      () => 15.52,
      0.14,
    );
    verge(
      green,
      () => 15.52,
      () => (side === 1 ? 16 : 160),
      -0.14,
    );
    if (side === 1) {
      strip(
        walk,
        (s) => fork(s) + 15.4,
        (s) => fork(s) + 15.65,
        -0.45,
      );
      if (milan)
        strip(
          walk,
          (s) => fork(s) + 32,
          (s) => fork(s) + 105,
          0.06,
        );
    }
    const outside = (s) => side * (fork(s) + width(s) - 0.44);
    strip(
      stripe,
      (s) => outside(s) - 0.066,
      (s) => outside(s) + 0.066,
      0.022,
    );
    for (let d of [11.69, 13.21]) {
      let x = (s) => offset(s, d);
      strip(
        shale,
        (s) => x(s) - 0.07,
        (s) => x(s) + 0.07,
        0.139,
      );
    }
    for (let j = 0; j < size; j += 8) {
      const s = start + j,
        f = frame(s, side),
        dist = fork(s);
      if (side > 0 || dist > 0.1)
        box(cream, 0.125, 0.02, 3.45, ...f.point(0, 0.026), f.yaw);
      if (j % 32 === 0) {
        box(shale, 0.107, 6.45, 0.107, ...at(s, offset(s, 10.43), 3.22));
        box(shale, 2.37, 0.1, 0.18, ...at(s, offset(s, 9.3), 6.4));
        box(gold, 0.84, 0.115, 0.39, ...at(s, offset(s, 8.51), 6.31));
      }
      if (side > 0) {
        box(shale, 0.087, 1.18, 0.087, ...at(s, offset(s, 15.17), 0.64));
        box(
          shale,
          0.092,
          0.084,
          8.46,
          ...frame(s + 4, side).point(15.17, 1.15),
          frame(s + 4, side).yaw,
        );
      }
    }
  }
  const walls = [facade(milan, 0), facade(milan, 1), facade(milan, 2)];
  function house(x, s, w, h, side) {
    box(walls[Math.floor(r() * 3)], 11, h, w, ...at(s, x, h / 2 + 3.45));
    box(cream, 11.44, 0.32, w + 0.28, ...at(s, x, h + 3.45));
    box(glass, 10.3, 3.66, w, ...at(s, x, 0.96));
    box(cream, 11.25, 0.4, w + 0.2, ...at(s, x, 3.57));
    if (!milan)
      for (let k of [-1, 1])
        box(
          tile,
          6.49,
          0.39,
          w + 0.87,
          ...at(s, x + k * 2.88, h + 4.81),
          0,
          0,
          -0.415 * k,
        );
    for (let k = -2; k <= 2; k++) {
      let z = s + (k * w) / 5;
      box(cream, 0.52, 3.67, 0.51, ...at(z, x - side * 5.45, 1.73));
      if (milan)
        for (let a of [-1, 1])
          box(
            cream,
            0.68,
            1.43,
            0.5,
            ...at(z + a * 0.4, x - side * 5.45, 3.07),
            0,
            a * 0.82,
          );
    }
  }
  for (let j = 10; j < size; j += 20) {
    let s = start + j,
      u = -edge(s),
      d = Math.max(fork(s - 10), fork(s + 10), fork(s));
    if (u > 80 && u < 400) {
      if (u < 200 || u > 290) house(-d - 22, s, 17, 9 + r() * 10, -1);
      if (milan) house(d + 39, s, 18, 14 + r() * 15, 1);
    } else if ((u > 110 && u < 450) || u > 561 || u < 70)
      house(-d - 22, s, 18, 11 + r() * 12, -1);
    if (u > 560 || u < 73) house(milan ? 46 : 65, s, 16, 10 + r() * 15, 1);
  }
  const transforms = [];
  for (let j = 0; j < size; j += 6) {
    const s = start + j;
    if (fork(s) > 12)
      transforms.push([
        new T.Matrix4()
          .makeRotationY(r() * 6)
          .scale(new T.Vector3(8, 10 + r() * 9, 8))
          .setPosition(...at(s, (r() - 0.5) * 8, -0.52)),
      ]);
    if (-edge(s) > 90 && -edge(s) < 410 && r() > 0.33)
      transforms.push([
        new T.Matrix4()
          .makeRotationY(r() * 6)
          .scale(new T.Vector3(11, 14, 11))
          .setPosition(...at(s, -fork(s) - 17, -0.41)),
      ]);
  }
  for (let item of assets.trees[0].lod)
    instances(root, item.g, item.m, transforms, false);
  const inTile = (s) => s >= start && s < start + size;
  const terminal = origin + sign * 520,
    depart = dir === -sign;
  if (inTile(terminal)) {
    for (let side of [-1, 1]) {
      const lib = side === sign,
        face = side > 0 ? 0 : Math.PI;
      const wallX = side * 20;
      box(walls[lib ? 1 : 0], 13, 12.6, 32, ...at(terminal, wallX, 8.44));
      box(glass, 14, 3.6, 32, ...at(terminal, wallX, 1.68));
      for (let i = -14; i <= 14; i += 2) {
        box(cream, 0.18, 3.52, 0.12, ...at(terminal + i, side * 12.94, 1.79));
        box(gold, 0.27, 0.12, 1.94, ...at(terminal + i, side * 12.91, 2.88));
        if (i % 4 === 0)
          box(tile, 0.44, 0.74, 1.66, ...at(terminal + i, side * 12.6, 0.41));
      }
      box(
        lib ? teal : tile,
        7.6,
        0.46,
        24,
        ...at(terminal, side * 12.23, 3.88),
      );
      for (let i of [-10, -6, 6, 10])
        box(cream, 0.27, 4, 0.27, ...at(terminal + i, side * 9.07, 2));
      for (let i of [-10, 10])
        box(stripe, 3.52, 0.024, 0.18, ...at(terminal + i, side * 6.57, 0.026));
      box(gold, 0.18, 0.036, 20, ...at(terminal, side * 8.34, 0.026));
      const name = lib ? "BIBLIOTHÈQUE" : "DÉPÔT";
      box(
        panel(name, lib ? "#08655e" : "#ac431c", true),
        10,
        1.88,
        0.18,
        ...at(terminal - side * 17.2, side * 12.01, 5.06),
        face,
      );
      box(
        panel(name, lib ? "#08655e" : "#ac431c", true),
        11.5,
        2,
        0.15,
        ...at(terminal + side * 4, side * 13.37, 5.52),
        (-side * Math.PI) / 2,
      );
    }
  }
  const tramS = origin + sign * (depart ? 454 : 35);
  if (inTile(tramS)) tram(root, milan, -dir, tramS);
  const other = origin + sign * (depart ? 210 : 455);
  if (inTile(other)) tram(root, milan, -dir, other);
  for (let j = 0; j < size; j += 12) {
    const s = start + j;
    if (-edge(s) < 480 || -edge(s) > 550) {
      const f = frame(s, -1);
      if (-edge(s) > 420 || -edge(s) < 75) house(-42, s, 11, 8 + r() * 12, -1);
    }
  }
  const crossing = origin + sign * (depart ? 425 : 48);
  if (inTile(crossing)) {
    const span = width(crossing) + 0.38;
    for (let x = -5; x <= 5; x++)
      box(cream, 0.49, 0.021, 3, ...at(crossing, x, 0.02));
    let choices = roads[+milan];
    if (dir < 0) choices = choices.toReversed();
    box(
      panel("↖ " + choices[0] + "       " + choices[1] + " ↗"),
      2 * span + 0.2,
      2.01,
      0.26,
      ...at(crossing, 0, 6.31),
      dir < 0 ? Math.PI : 0,
    );
    for (let side of [-1, 1]) {
      box(shale, 0.175, 7, 0.175, ...at(crossing, side * span, 3.5));
      box(glass, 0.54, 1.18, 0.51, ...at(crossing, side * span, 3.68));
      box(
        paint(0x39f0af),
        0.36,
        0.33,
        0.62,
        ...at(crossing, side * span, 3.43),
      );
    }
  }
  finish();
  return { root, start };
}
