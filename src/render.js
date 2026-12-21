import * as T from "./vendor/three.module.min.js";
import { HDRLoader } from "./vendor/HDRLoader.js";
import { fleet, compact } from "./fleet.js";
import { coupe } from "./gt.js";
import { landscape } from "./alps.js";
import { spruce, scrub } from "./spruce.js";
import { contact, batch, pbr, paint, mesh } from "./mesh.js";
import { pass } from "./pass.js";
import { profiles, frame, pose, clamp, smooth, edge } from "./route.mjs";
import { resources } from "./resources.js";
async function load(opt) {
  const base = "./pack/v7/",
    tex = new T.TextureLoader();
  const url = (key) => base + key;
  async function texture(path, color = true) {
    let t = await tex.loadAsync(url(path + ".webp"));
    if (color) t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = opt.shadow ? 8 : 2;
    return t;
  }
  const asphalt = "surfaces/asphalt_02/" + opt.texture + "/",
    sky = "sky/grasslands_sunset/";
  const files = {
    road: texture(asphalt + "diff"),
    normal: texture(asphalt + "nor", false),
    orm: texture(asphalt + "orm", false),
    grass: texture("surfaces/Grass004/" + opt.texture + "/diff"),
    rock: texture("surfaces/mossy_rock/" + opt.texture + "/diff"),
    sky: texture(sky + "bg_" + (opt.shadow ? 2048 : 1024)),
    env: new HDRLoader().loadAsync(
      url(sky + "env_" + (opt.shadow ? 512 : 256) + ".hdr"),
    ),
    trees: [spruce(0), spruce(1)],
    scrub: scrub(),
    concrete: texture("../v74/surfaces/Concrete034/512/diff"),
    wood: texture("../v74/surfaces/WoodSiding001/512/diff"),
    plaster: texture("../v74/surfaces/Plaster001/512/diff"),
  };
  return Object.fromEntries(
    await Promise.all(
      Object.entries(files).map(async ([k, p]) => [k, await p]),
    ),
  );
}

export async function sceneFor(car, prefs, canvas, avatar) {
  const opt = profiles[prefs.quality];
  const assets = await load(opt);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.09, 7100);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: opt.aa,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = !!opt.shadow;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  assets.env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = assets.env;
  scene.environmentIntensity = 0.65;
  scene.fog = new T.Fog(0xafabc0, 42, opt.shadow ? 690 : 490);
  scene.add(new T.HemisphereLight(0xbacbff, 0x897895, 0.68));
  const sun = new T.DirectionalLight(0xffce8c, 3.43);
  scene.add(sun, sun.target);
  sun.castShadow = !!opt.shadow;
  sun.shadow.mapSize.set(opt.shadow, opt.shadow);
  Object.assign(sun.shadow.camera, {
    left: -52,
    right: 52,
    bottom: -45,
    top: 45,
    near: 1,
    far: 240,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.026;
  sun.shadow.bias = -0.00013;
  scene.environmentRotation.y = 0.86;
  const shade = contact(),
    hero =
      car.vehicle === "gt"
        ? coupe(scene, shade, !opt.shadow)
        : compact(scene, shade),
    land = landscape(scene, opt, assets),
    road = pass(scene, opt, assets, car.dir),
    traffic = fleet(scene, car, shade);
  const driver = batch(hero.root),
    skin = pbr(avatar.skin),
    hair = pbr(avatar.hair),
    shirt = pbr(avatar.shirt);
  let h = car.vehicle === "gt" ? 1.031 : 1.234;
  driver.add(new T.SphereGeometry(0.129, 16, 10), skin, -0.377, h, -0.1);
  driver.add(
    new T.SphereGeometry(0.138, 16, 9, 0, Math.PI * 2, 0, 1.57),
    hair,
    -0.377,
    h + 0.023,
    -0.1,
  );
  if (avatar.long) driver.box(hair, 0.24, 0.21, 0.103, -0.377, h - 0.04, 0.006);
  driver.box(shirt, 0.35, 0.37, 0.22, -0.377, h - 0.248, -0.1);
  driver.add(
    new T.TorusGeometry(0.144, 0.019, 6, 18),
    pbr(0x152334),
    -0.377,
    h - 0.147,
    -0.447,
    0,
    0.37,
  );
  for (let d of [-1, 1])
    driver.add(
      new T.SphereGeometry(0.053, 9, 6),
      skin,
      -0.377 + d * 0.129,
      h - 0.115,
      -0.427,
    );
  const seat = pbr(0x212531, 0.1, 0.84);
  for (let sign of [-1, 1]) {
    driver.box(
      seat,
      0.445,
      0.414,
      0.135,
      0.372 * sign,
      h - 0.239,
      0.125,
      0,
      -0.17,
    );
    driver.box(seat, 0.236, 0.127, 0.11, 0.372 * sign, h - 0.037, 0.17);
  }
  driver.box(seat, 1.32, 0.075, 0.49, 0, h - 0.291, 0.88);
  driver.finish();
  const indicators = [-1, 1].map((side) => {
    const o = mesh(
      hero.root,
      new T.BoxGeometry(0.152, 0.065, 0.038),
      paint(0xff9c18, { toneMapped: false }),
      false,
    );
    o.position.set(
      side * 0.674,
      car.vehicle === "gt" ? 0.758 : 0.85,
      car.vehicle === "gt" ? 2.248 : 2.112,
    );
    return o;
  });
  const headlight = new T.PointLight(0xffe6cc, 0, 19);
  scene.add(headlight);
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        opt.pixels,
        Math.sqrt(
          (opt.shadow ? (opt.shadow === 4096 ? 5500000 : 2500000) : 1050000) /
            (innerWidth * innerHeight),
        ),
      ),
    );
    renderer.setSize(innerWidth, innerHeight, false);
  }
  resize();
  renderer.info.autoReset = false;
  let stats = {},
    shadowCalls = 0,
    shadowTriangles = 0;
  const depth = renderer.shadowMap.render.bind(renderer.shadowMap);
  renderer.shadowMap.render = (...args) => {
    depth(...args);
    shadowCalls = renderer.info.render.calls;
    shadowTriangles = renderer.info.render.triangles;
  };
  function draw(showcase = false) {
    const { s, dir, view, side, branch, x, v } = car;
    const start = performance.now();
    road(s, car.time);
    traffic();
    const created = performance.now() - start;
    const speed = clamp(v / 48),
      p = pose(s, dir, branch, x);
    hero.root.position.set(...p.p);
    hero.root.rotation.set(p.pitch, p.yaw - side * 0.019, -side * 0.006, "YXZ");
    hero.root.visible = view !== 2 || showcase;
    hero.update(car);
    indicators.forEach(
      (lamp, i) =>
        (lamp.visible = car.signal === 2 * i - 1 && car.time % 1 < 0.52),
    );
    const portrait = Math.max(0, 1 - camera.aspect);
    camera.fov = (view === 2 ? 68 : 50) + speed * 7 + portrait * 32;
    camera.updateProjectionMatrix();
    const D = new T.Vector3(0, 0, -1).applyEuler(
      new T.Euler(p.pitch, p.yaw, 0, "YXZ"),
    );
    const right = new T.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
    const point = (forward, up, lateral = 0) =>
      hero.root.position
        .clone()
        .addScaledVector(D, forward)
        .addScaledVector(right, lateral)
        .add(new T.Vector3(0, up, 0));
    const back =
      (view === 1 ? 10 : view === 2 ? -0.72 : 6.62) +
      (view === 2 ? 0 : portrait * 3 + speed * 0.28);
    const height = view === 1 ? 4.12 : view === 2 ? 1.31 : 2.34;
    const far = frame(s + dir * 22, branch);
    const aim = point(
      22,
      view === 1 ? -1.98 : view === 2 ? 1.04 : 0.33,
      side * 0.26,
    );
    aim.lerp(new T.Vector3(...far.point(dir * x, aim.y - far.y)), 0.32);
    camera.position.copy(
      point(-back, height + Math.sin(s * 0.81) * speed * 0.011, -side * 0.095),
    );
    camera.lookAt(aim);
    camera.rotateZ(side * 0.0029);
    if (showcase) {
      camera.fov = 52 + portrait * 27;
      camera.updateProjectionMatrix();
      camera.position.copy(point(-5.65, 1.62, -2.35));
      camera.lookAt(point(0.25, 1.24, portrait ? 0 : -1.84));
    }
    const inside = smooth(6098, 6135, s) * (1 - smooth(7765, 7802, s));
    sun.target.position.copy(point(20, 0));
    sun.position
      .copy(sun.target.position)
      .add(new T.Vector3(dir * 76, 43, -52 * dir));
    sun.intensity = 3.43 * (1 - inside);
    scene.environmentIntensity = 0.65 - 0.44 * inside;
    headlight.position.copy(point(4, 2));
    headlight.intensity = inside * 103;
    scene.fog.color.setHex(0xafabc0).lerp(new T.Color(0x181e32), inside);
    scene.fog.far = (opt.shadow ? 650 : 470) * (1 - 0.68 * inside);
    land(camera, dir);
    renderer.info.reset();
    renderer.render(scene, camera);
    const info = renderer.info;
    stats = {
      ...road.count(),
      calls: info.render.calls - shadowCalls,
      triangles: info.render.triangles - shadowTriangles,
      shadowCalls,
      shadowTriangles,
      ...info.memory,
      sectorMs: created,
      submitMs: performance.now() - start,
    };
    return stats;
  }
  return {
    draw,
    resize,
    canvas,
    stats: () => stats,
    sync() {
      const gl = renderer.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
    dispose() {
      road.dispose();
      for (let o of resources(scene)) o.dispose();
      assets.env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
