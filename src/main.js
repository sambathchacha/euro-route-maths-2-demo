import { trip, mode, fleet, clamp } from "./route.mjs";
import {
  fresh,
  begin,
  active,
  advance,
  ask,
  respond,
  buy,
  proceed,
} from "./mission.js";
import { skills, P } from "./learning.js";
import { connect, save, recover } from "./storage.js";
import { audio, unlock, read, stopVoice, hasVoice } from "./audio.js";
import {
  clear,
  input,
  controls,
  safe,
  showView,
  closeView,
  render,
  resize,
  probe,
  sync,
} from "./drive.js";
import { markup, updateHud, $ } from "./ui.js";

const u = {
  page: "home",
  dir: 1,
  auto: true,
  confirm: false,
  pack: "Pack alpin · connexion locale",
};
let d,
  shown,
  portrait,
  epoch = 0,
  last = 0,
  stamp = 0,
  toast,
  loss = false,
  arrival,
  ready = false;
const running = () => u.page === "drive" && ready && !loss;
const showcase = () =>
  ["home", "map", "garage", "prefs", "mentor"].includes(u.page);
const msg = (text) => {
  clearTimeout(toast);
  $("toast").hidden = false;
  $("toast").textContent = text;
  toast = setTimeout(() => ($("toast").hidden = true), 3300);
};
function store() {
  if (loss || !d) return;
  save(d).catch((e) => {
    loss = true;
    clear();
    stopVoice();
    audio(d.prefs, null, false);
    $("ui").innerHTML =
      '<section class="panel"><h2>Partie à synchroniser</h2>La sauvegarde a changé ou n’est pas accessible. Recharge la dernière version enregistrée.<p></p><button data-act="reload">Recharger</button></section>';
  });
}
function draw() {
  if (loss) return;
  clear();
  clearTimeout(arrival);
  stopVoice();
  document.body.classList.remove("hide");
  $("ui").innerHTML = markup(d, u);
  const c = active(d);
  if (u.page === "drive") {
    updateHud(c);
    last = performance.now();
  }
  if (u.page === "arrival") {
    arrival = setTimeout(() => act("finish"), 3500);
  }
  if (u.page === "activity" && c.q.help)
    $("ui").querySelector(".hint")?.scrollIntoView({ block: "nearest" });
  audio(
    d.prefs,
    showcase() ? null : c,
    !["pause", "loading", "error"].includes(u.page),
  );
}
function goto(page) {
  u.page = page;
  u.confirm = false;
  draw();
}
async function scene(preview = false) {
  const key = ++epoch;
  ready = false;
  const car = preview
    ? trip(u.dir, true, d.mode === "adventure" ? d.vehicle : d.freeCar)
    : active(d);
  if (preview) {
    car.s = u.dir === 1 ? -440 : 14440;
    car.x = 2.4;
  }
  try {
    const result = await showView(car, d.prefs, d.avatar, preview);
    if (!result || key !== epoch) return;
    shown = car;
    ready = true;
    last = performance.now();
    if (u.page === "loading") goto(car.phase);
  } catch (err) {
    if (key !== epoch) return;
    console.error(err);
    ready = false;
    if (preview) msg("WebGL 2 est nécessaire pour prendre la route.");
    else goto("error");
  }
}
function home(page = "home") {
  clear();
  store();
  goto(page);
  scene(true);
}
function resume() {
  if (ready && shown === active(d)) {
    goto(active(d).phase);
    render();
    return;
  }
  goto("loading");
  scene();
}
function transport() {
  const c = active(d);
  store();
  goto(c.phase);
  if (ready) render();
}
function pause() {
  if (!active(d) || showcase() || u.page === "error") return;
  if (u.page === "pause") {
    resume();
    return;
  }
  store();
  goto("pause");
}
function act(code) {
  let [a, ...rest] = code.split(":"),
    v = rest.join(":");
  if (a === "reload") return location.reload();
  if (a === "recover") return recover().then(start);
  if (loss || !d) return;
  let c = active(d),
    q = c?.q;
  unlock();
  if (a === "pause") return pause();
  if (a === "hide") return document.body.classList.toggle("hide");
  if (a === "home" || a === "garage") return home(a);
  if (a === "mentor" || a === "prefs") return goto(a);
  if (a === "resume" && c) return resume();
  if (a === "play" || a === "return") {
    if (a === "play") d.mode = v;
    else u.dir = -c.dir;
    goto("map");
    store();
    if (
      !ready ||
      shown.dir !== u.dir ||
      shown.vehicle !== (d.mode === "adventure" ? d.vehicle : d.freeCar)
    )
      scene(true);
    return;
  }
  if (a === "dir") {
    u.dir = Number(v);
    draw();
    scene(true);
    return;
  }
  if (a === "pilot") {
    u.auto = v === "auto";
    draw();
    return;
  }
  if (a === "start") {
    if (c && c.phase !== "card" && !u.confirm) {
      u.confirm = true;
      draw();
      return;
    }
    begin(d, u.dir, u.auto);
    store();
    resume();
    return;
  }
  if (a === "profile") {
    if (d.prefs.quality === v) return;
    d.prefs.quality = v;
    store();
    draw();
    scene(showcase());
    return;
  }
  if (a === "toggle") {
    d.prefs[v] = !d.prefs[v];
    draw();
    store();
    return;
  }
  if (a === "avatar") {
    const [k, values] = [
      ["skin", ["#c68861", "#f5c29a", "#77402a", "#ad6646"]],
      ["hair", ["#321e1c", "#c68e52", "#ae4827", "#171823"]],
      ["long", [false, true]],
      ["shirt", ["#fe6f37", "#14afa6", "#5b55af", "#db4966"]],
    ][+v];
    d.avatar[k] = values[(values.indexOf(d.avatar[k]) + 1) % values.length];
    draw();
    store();
    scene(true);
    return;
  }
  if (a === "car") {
    buy(d, v);
    if (d.mode === "adventure" && !d.owned.includes(v))
      return msg("Une livraison rapporte 100 crédits.");
    draw();
    store();
    scene(true);
    return;
  }
  if (!c) return;
  if (a === "assist") c.assist = !c.assist;
  if (a === "mode") mode(c, !c.auto);
  if (a === "safe") {
    safe(c);
    transport();
    return;
  }
  if (a === "cam") {
    c.view = (c.view + 1) % 3;
    if (ready) render();
  }
  if (a === "rate") c.rate = { 1: 2, 2: 5, 5: 10, 10: 1 }[c.rate];
  if (a === "left" || a === "right") {
    const value = a === "left" ? -1 : 1;
    c.signal = c.signal === value ? 0 : value;
    c.choice = c.signal;
  }
  if (a === "skip" && c.phase === "drive") {
    advance(d, 0, {}, true);
    transport();
    return;
  }
  if (
    (a === "finish" && c.phase === "arrival") ||
    (a === "go" && ["station", "done"].includes(c.phase))
  ) {
    proceed(d);
    transport();
    return;
  }
  if (a === "optional" && c.phase === "station") {
    c.phase = "activity";
    ask(d);
    transport();
    return;
  }
  if (c.phase === "activity" && q) {
    if (a === "listen") {
      const ok = read(q.enonce, d.prefs, c, () =>
        audio(d.prefs, c, u.page === "activity"),
      );
      if (ok && q.piste === "lecture") {
        q.listened = true;
        store();
      }
      $("voiceInfo").textContent = ok
        ? "Lecture en cours…"
        : !d.prefs.sound || !d.prefs.voice
          ? "Voix désactivée dans les réglages."
          : "Voix française locale indisponible. Lis le texte ou utilise Aide.";
      return;
    }
    if (a === "help") {
      q.help = Math.min(3, q.help + 1);
      q.error = false;
    }
    if (a === "count") {
      const n = q.count ?? q.a,
        remain = Math.abs(n - Number(q.reponse));
      q.count = n + Math.sign(+q.reponse - n) * (remain >= 10 ? 10 : 1);
    }
    if (a === "scan") q.scan = ((q.scan || 0) + 1) % 3;
    if (a === "pick") q.input = v;
    if (a === "check" || a === "guided") {
      if (!q.input && a === "check")
        return msg("Choisis ou écris une réponse.");
      const str =
        a === "guided"
          ? q.operation && !q.understood
            ? q.operation
            : q.reponse
          : q.input;
      respond(d, str);
      if (c.phase === "done") {
        transport();
        return;
      }
    }
  }
  if (u.page === "drive" && ["cam", "left", "right", "rate"].includes(a)) {
    updateHud(c);
    $("tools").firstElementChild.textContent = "Vue " + (c.view + 1);
    if (c.auto)
      $("bar").querySelector("[data-act=rate]").textContent = "×" + c.rate;
    store();
    return;
  }
  draw();
  store();
}
$("ui").onclick = (e) => {
  let b = e.target.closest("[data-act]");
  if (b) act(b.dataset.act);
  else if (document.body.classList.contains("hide"))
    document.body.classList.remove("hide");
};
$("ui").oninput = (e) => {
  if (e.target.id === "answer") {
    const q = active(d).q;
    q.input = e.target.value = e.target.value.replace(/\D/g, "");
    store();
  }
  if (e.target.id === "radio") {
    d.prefs.radio = Number(e.target.value);
    store();
  }
};
$("ui").onchange = (e) => {
  const k = e.target.dataset.pref;
  if (!k) return;
  const school = d.school;
  if (["add", "sub", "prob"].includes(k))
    P.unlock(skills(school), k, Number(e.target.value));
  else school[k] = k === "max" ? Number(e.target.value) : e.target.value;
  draw();
  store();
};
addEventListener("keydown", (e) => {
  if (
    e.target.matches?.("svg [data-act]") &&
    ["Enter", "Space"].includes(e.code)
  ) {
    e.preventDefault();
    act(e.target.dataset.act);
    return;
  }
  if (e.key === "Enter" && e.target.id === "answer") act("check");
  if (
    u.page === "pause" &&
    ["Space", "Escape", "KeyP"].includes(e.code) &&
    !e.repeat
  ) {
    e.preventDefault();
    e.stopImmediatePropagation();
    act("resume");
  }
});
controls(act, running);
function blur() {
  clear();
  last = 0;
  stopVoice();
  if (d) {
    if (["drive", "arrival", "loading"].includes(u.page)) pause();
    else store();
    audio(d.prefs, null, false);
  }
}
addEventListener("blur", blur);
addEventListener("pagehide", blur);
addEventListener("visibilitychange", () => {
  if (document.hidden) blur();
});
addEventListener("resize", () => {
  clear();
  resize(showcase());
});
const scripted = ["test", "clock"].every((k) =>
  new URLSearchParams(location.search).has(k),
);
function loop(now) {
  const dt = last ? clamp((now - last) / 1000, 0, 0.2) : 0;
  last = now;
  {
    if (running() && !scripted) {
      const c = active(d);
      advance(d, dt, input());
      if (c.phase !== "drive") transport();
      else {
        render();
        updateHud(c);
        audio(d.prefs, c, true);
        if (now - stamp > 800) {
          stamp = now;
          store();
        }
      }
    }
  }
  requestAnimationFrame(loop);
}
function start(data) {
  if (!data) {
    $("ui").innerHTML =
      '<section class="panel"><h2>Partie à récupérer</h2><p>Ce format est inconnu ou endommagé. Une copie est conservée sur cet appareil.</p><button data-act="recover">Repartir avec une copie protégée</button></section>';
    return;
  }
  d = data;
  goto("home");
  scene(true);
  requestAnimationFrame(loop);
}
connect()
  .then(start)
  .catch(() => {
    $("ui").innerHTML =
      '<section class="panel">Stockage local inaccessible. Autorise IndexedDB pour conserver ta partie.</section>';
  });
if (new URLSearchParams(location.search).has("test"))
  window.erm2 = {
    get state() {
      return d;
    },
    get car() {
      return active(d);
    },
    get page() {
      return u.page;
    },
    get ready() {
      return ready;
    },
    input,
    step: (dt) => {
      advance(d, dt, input());
      transport();
    },
    render,
    probe,
    sync,
    act,
    advance: (dt, i) => {
      advance(d, dt, i);
      transport();
    },
    store,
  };

function pack(text) {
  u.pack = text;
  if ($("pack")) $("pack").textContent = text;
}
if ("serviceWorker" in navigator && isSecureContext) {
  pack("Pack alpin · vérification…");
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .then((reg) => {
      const candidate = reg.installing;
      if (candidate)
        candidate.onstatechange = () => {
          if (candidate.state === "redundant" && !reg.active)
            pack("Pack incomplet · connexion requise");
        };
      return navigator.serviceWorker.ready;
    })
    .then(() => pack("Hors ligne · Zurich ↔ Milan disponible"))
    .catch(() => pack("Installation indisponible · connexion requise"));
} else pack("Hors ligne sur localhost ou HTTPS");
