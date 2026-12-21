import { fleet, cities, km, names, edge, city, section } from "./route.mjs";
import { active } from "./mission.js";
import { P, skills } from "./learning.js";
import { guidance } from "./drive.js";
export const $ = (id) => document.getElementById(id);
export const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (a, t, cls = "") =>
  '<button class="' + cls + '" data-act="' + a + '">' + t + "</button>";
const chip = (a, t, on) => btn(a, t, on ? "selected" : "");
const header = (small, big) =>
  "<small>" + small + "</small><h2>" + big + "</h2>";
const profile = (p) =>
  '<div class="row">' +
  ["low", "high", "ultra"]
    .map((q, i) =>
      chip("profile:" + q, ["Low", "High", "Ultra"][i], p.quality === q),
    )
    .join("") +
  "</div>";
const voice = btn("listen", "▷ Écouter", "quiet");
const title =
  '<div class="brand"><img src="./icon.svg" width="47" height="47" alt=""><b>EURO-ROUTE<br>MATHS <i>2</i></b></div>';
function portrait(a) {
  return `<svg class="face" viewBox="0 0 100 100" aria-label="Portrait"><circle cx="50" cy="50" r="49" fill="#ffd68b"/><path d="M12 90Q50 54 88 90Q50 111 12 90" fill="${a.shirt}"/><path fill="${a.hair}" d="M19 48a31 34 0 1 1 62 0v${a.long ? 34 : 7}H19Z"/><ellipse cx="50" cy="49" rx="26" ry="29" fill="${a.skin}"/><path fill="${a.hair}" d="M20 43Q38 41 51 24Q64 39 80 37Q64 -8 26 20Z"/><g fill="#24172b"><circle cx="40" cy="48" r="3"/><circle cx="60" cy="48" r="3"/></g><path d="M42 60q8 8 16 0" fill="none" stroke="#632d29" stroke-width="3" stroke-linecap="round"/></svg>`;
}
function map(dir) {
  return `<svg class="map" viewBox="0 0 410 168" aria-label="Carte schématique des Alpes"><path fill="#cfe5cc" d="M0 0H410V168H0Z"/><path d="M0 90L107 38 172 64 212 29 301 75 405 38 410 120 248 145 151 113 0 156Z" fill="#b3d3be"/><path fill="none" stroke="#fff9" stroke-width="2" d="M8 32L120 79 178 61 223 122 364 75M59 0L42 117 180 145 239 168M282 0L264 111 409 143"/><g fill="#fff"><path d="M42 103l18-27 21 27 16-21 25 29ZM257 57l18-23 13 18 21-28 25 33ZM160 149l18-26 20 26Z"/></g><path d="M131 20q29 21 15 36q-9-24-15-36M227 95l-15-10 4 25-17-1 20 10Z" fill="#4aacc2"/><path d="M123 35C207 35 139 98 226 91S211 129 260 137" stroke="#123856" stroke-width="7" stroke-linecap="round" fill="none"/><g fill="#ffae35" stroke="#123856" stroke-width="4"><circle cx="123" cy="35" r="9"/><circle cx="260" cy="137" r="9"/></g><path d="m-11-8 22 8-22 8Z" fill="#fe8423" transform="translate(192 91) rotate(${dir === 1 ? 10 : 190})"/><g font-size="21" font-weight="800" fill="#10263e"><text x="40" y="40">Zurich</text><text x="278" y="145">Milan</text></g><g tabindex="0" role="button" aria-label="Partir de Zurich" data-act="dir:1"><rect x="17" y="6" width="126" height="56" fill="transparent"/></g><g tabindex="0" role="button" aria-label="Partir de Milan" data-act="dir:-1"><rect x="235" y="108" width="135" height="58" fill="transparent"/></g></svg>`;
}
const wrap = (body, css = "") =>
  '<section class="panel ' + css + '">' + body + "</section>";
function settings(d) {
  const p = d.prefs;
  return (
    header("Préférences", "Son et image") +
    profile(p) +
    '<div class="row">' +
    Object.entries({
      sound: "Son",
      engine: "Moteur",
      music: "Radio",
      voice: "Voix",
      rain: "Pluie",
    })
      .map(([k, t]) => chip("toggle:" + k, t + (p[k] ? " ✓" : " ×"), p[k]))
      .join("") +
    '</div><label>Volume radio <input type="range" min="0" max="1" step=".05" id="radio" value="' +
    p.radio +
    '"></label>'
  );
}
function garage(d) {
  const free = d.mode === "creative",
    car = free ? d.freeCar : d.vehicle;
  return wrap(
    header(
      free ? "Créatif" : "Aventure · " + d.credits + " crédits",
      "Mon garage",
    ) +
      '<div class="row">' +
      Object.entries(fleet)
        .map(([id, f]) =>
          chip(
            "car:" + id,
            f.name +
              (!free && !d.owned.includes(id)
                ? " · " + f.price + " crédits"
                : ""),
            id === car,
          ),
        )
        .join("") +
      '</div><div class="person">' +
      portrait(d.avatar) +
      '<div class="row">' +
      ["Teint", "Cheveux", "Coiffure", "Haut"]
        .map((a, i) => btn("avatar:" + i, a))
        .join("") +
      "</div></div><h3>Mes cartes postales</h3>" +
      (d.cards
        .map(
          (k) =>
            '<span class="stamp">' +
            (k === "MIL" ? "Milan" : "Zurich") +
            "</span>",
        )
        .join("") || "Livre des livres pour recevoir ta première carte.") +
      "<p>Le choix de voiture s’applique au prochain départ.</p>" +
      btn("home", "Accueil", "primary"),
  );
}
function mentor(d) {
  const o = d.school,
    sk = skills(o);
  function select(k, t, items) {
    return (
      "<label>" +
      t +
      '<select data-pref="' +
      k +
      '">' +
      items
        .map(
          ([v, n]) =>
            '<option value="' +
            v +
            '" ' +
            (String(o[k]) === String(v) ? "selected" : "") +
            ">" +
            n +
            "</option>",
        )
        .join("") +
      "</select></label>"
    );
  }
  const grades = [
    ["CP", "CP"],
    ["CE1", "CE1"],
  ];
  const report = (t) => {
    let n = t.stat.reduce((s, j) => s + j.n, 0),
      f = t.stat.reduce((s, j) => s + j.f, 0);
    return f + " / " + n + " sans aide";
  };
  return wrap(
    header("Suivi local", "Espace Mentor") +
      select("math", "Calcul", grades) +
      select("focus", "Chargement", [
        ["auto", "Alternance"],
        ["addition", "Addition"],
        ["soustraction", "Soustraction"],
      ]) +
      (o.math === "CP"
        ? select("max", "Quantités", [
            [10, "Jusqu’à 10"],
            [20, "Jusqu’à 20"],
          ])
        : "") +
      Object.entries(sk.tracks)
        .map(
          ([k, t], i) =>
            '<div class="report">' +
            ["Addition", "Soustraction", "Problèmes · sens"][i] +
            " · " +
            report(t) +
            (o.math === "CE1"
              ? select(
                  k,
                  "Palier",
                  P.LABELS[k].map((n, j) => [j, n]),
                )
              : "") +
            "</div>",
        )
        .join("") +
      "<p>Calcul dans les problèmes<br>+ " +
      report(sk.tracks.prob.calc.add) +
      "<br>− " +
      report(sk.tracks.prob.calc.sub) +
      "</p>" +
      select("reading", "Français", grades) +
      select("text", "Consigne", [
        ["auto", "Alternance"],
        ["lecture", "Décodage"],
        ["comprehension", "Compréhension"],
      ]) +
      Object.entries(o.literacy[o.reading])
        .map(
          ([k, a]) =>
            "<p>" +
            (k === "lecture" ? "Décodage" : "Compréhension") +
            " · " +
            a.filter((i) => i === "F").length +
            " / " +
            a.length +
            " sans aide</p>",
        )
        .join("") +
      "<p>Les changements concernent les prochaines questions.</p>" +
      btn("home", "Terminé", "primary"),
  );
}
function exercise(c) {
  const q = c.q,
    op = q.operation && !q.understood;
  const choices = op ? ["+", "-"] : q.choix;
  const answer = op ? q.operation : q.reponse;
  let clue = "";
  if (q.help >= 1) clue = '<div class="hint"><b>Indice</b> · ' + esc(q.indice);
  if (q.help >= 2) {
    if (op)
      clue += "<p>Faut-il réunir deux groupes ou enlever des livres ?</p>";
    else if (q.a !== undefined)
      clue +=
        "<p>Commence à " +
        q.a +
        ". " +
        (q.op === "add" ? "Avance" : "Recule") +
        " de " +
        Math.floor(q.b / 10) +
        " dizaine(s) puis de " +
        (q.b % 10) +
        " unité(s).</p>" +
        btn("count", "Faire un bond") +
        " <b>" +
        (q.count ?? q.a) +
        "</b>";
    else
      clue +=
        "<p>Relis lentement, puis compare les réponses une par une.</p>" +
        btn("scan", "Comparer les mots") +
        " " +
        esc(q.choix[q.scan || 0]);
  }
  if (q.help >= 3)
    clue +=
      "<p>" +
      (op
        ? q.op === "add"
          ? "Il faut ajouter."
          : "Il faut retirer."
        : q.op
          ? q.a +
            " " +
            (q.op === "add" ? "+" : "−") +
            " " +
            q.b +
            " = " +
            q.reponse
          : "Réponse · " + esc(q.reponse)) +
      "</p>" +
      btn("guided", "Continuer ensemble", "primary");
  if (clue) clue += "</div>";
  const form = choices
    ? '<div class="row">' +
      choices
        .map((t) =>
          chip(
            "pick:" + esc(t),
            t === "+" ? "+ Ajouter" : t === "-" ? "− Retirer" : esc(t),
            q.input === t,
          ),
        )
        .join("") +
      "</div>"
    : '<input id="answer" aria-label="Réponse" value="' +
      esc(q.input) +
      '" inputmode="numeric" maxlength="3" placeholder="?">';
  return wrap(
    header(
      "Étape " + (c.stage + 1) + " / 3 · " + q.niveau,
      ["Charger les livres", "Lire le message", "Préparer la livraison"][
        c.stage
      ],
    ) +
      '<p class="prompt">' +
      esc(q.enonce) +
      "</p>" +
      voice +
      '<p id="voiceInfo" role="status"></p>' +
      (op
        ? "<b>Quelle opération choisir ?</b>"
        : q.understood
          ? "<b>Maintenant, calcule.</b>"
          : "") +
      form +
      '<div class="row">' +
      btn("check", "Valider", "primary") +
      btn("help", "Aide") +
      "</div>" +
      (q.error
        ? '<p role="status">Essaie encore. Tu peux demander un indice.</p>'
        : "") +
      clue +
      btn("pause", "Pause", "quiet"),
    "exercise",
  );
}
export function hud(d) {
  let c = active(d);
  return (
    '<div id="hud"><div id="route"><small id="district"></small><b id="nav"></b><span id="goal"></span></div><div id="tools">' +
    btn("cam", "Vue " + (c.view + 1)) +
    btn("pause", "Pause") +
    '</div><div id="navrail">' +
    btn("left", "←") +
    btn("right", "→") +
    '</div><div id="cluster"><strong id="speed"></strong><small>KM/H</small><meter min="0" max="100" id="tank"></meter><span id="reserve"></span></div><div id="bar">' +
    btn("mode", c.auto ? "Auto" : "Manuel") +
    (c.auto ? btn("rate", "×" + c.rate) : "") +
    btn("skip", "Passer") +
    "</div>" +
    (!c.auto
      ? '<div id="touch">' +
        [
          ["ArrowLeft", "‹"],
          ["ArrowRight", "›"],
          ["KeyB", "R"],
          ["ArrowDown", "−"],
          ["ArrowUp", "+"],
        ]
          .map(
            ([key, v]) => '<button data-key="' + key + '">' + v + "</button>",
          )
          .join("") +
        "</div>"
      : "") +
    "</div>"
  );
}
export function updateHud(c) {
  if (!$("hud")) return;
  let g = guidance(c);
  $("district").textContent = g.hint;
  $("nav").textContent = g.label;
  $("goal").textContent = g.distance + " · " + g.remaining + " sur l’axe";
  $("speed").textContent =
    (c.v < 0 ? "R " : "") + Math.round(Math.abs(c.v) * 3.6);
  $("tank").value = c.fuel;
  $("reserve").textContent = Math.floor(c.fuel) + " %";
  for (let [i, b] of [...$("navrail").children].entries())
    b.classList.toggle("selected", c.signal === i * 2 - 1);
}
export function markup(d, u) {
  const c = active(d),
    going = u.dir === 1,
    auto = u.auto,
    free = d.mode === "creative";
  switch (u.page) {
    case "home":
      return wrap(
        title +
          '<div class="kicker">CHAPITRE 01 &nbsp; / &nbsp; LES ALPES</div><h1>Les livres<br>des Alpes<span>.</span></h1><p>De Zurich à Milan, une bibliothèque t’attend.</p>' +
          (c && c.phase !== "card"
            ? btn(
                "resume",
                "Reprendre · " + (free ? "Créatif" : "Aventure"),
                "primary wide",
              )
            : "") +
          '<div class="row">' +
          btn(
            "play:adventure",
            "Aventure →",
            !c || c.phase === "card" ? "primary" : "",
          ) +
          btn("play:creative", "Créatif") +
          '</div><div class="row">' +
          btn("garage", portrait(d.avatar) + " Garage") +
          btn("mentor", "Mentor") +
          btn("prefs", "Réglages") +
          '</div><small id="pack">' +
          u.pack +
          "</small>",
        "home",
      );
    case "map":
      return wrap(
        header(free ? "Créatif" : "Aventure", "Choisis ton voyage") +
          map(u.dir) +
          '<div class="row">' +
          chip("dir:1", "Zurich → Milan", going) +
          chip("dir:-1", "Milan → Zurich", !going) +
          "</div><p>Livrer les livres à " +
          (going ? "Milan" : "Zurich") +
          " · 280 km<br>Dépôt et 2 aires · " +
          (free ? "exercices au choix" : "3 étapes") +
          '</p><div class="row">' +
          chip("pilot:auto", "Automatique", auto) +
          chip("pilot:manual", "Manuel", !auto) +
          '</div><p id="pack">' +
          u.pack +
          "</p>" +
          (c && c.phase !== "card"
            ? btn("resume", "Reprendre la mission en cours", "primary wide")
            : "") +
          '<div class="row">' +
          btn("home", "Retour") +
          btn(
            "start",
            u.confirm
              ? "Remplacer et partir"
              : c && c.phase !== "card"
                ? "Nouveau voyage"
                : "Au dépôt →",
            "primary",
          ) +
          "</div>",
      );
    case "garage":
      return garage(d);
    case "mentor":
      return mentor(d);
    case "prefs":
      return wrap(settings(d) + btn("home", "Retour", "primary"));
    case "pause":
      return wrap(
        header(
          "En pause · " + km(c.meters).toFixed(1) + " km parcourus",
          "Ton voyage",
        ) +
          '<div class="row">' +
          btn("resume", "Reprendre", "primary") +
          btn("garage", "Garage") +
          btn("home", "Accueil") +
          '</div><div class="row">' +
          btn("mode", c.auto ? "Automatique" : "Manuel") +
          chip("assist", "Maintien de voie", c.assist) +
          (c.phase === "drive" ? btn("safe", "Point sûr") : "") +
          "</div>" +
          settings(d) +
          "<p>Flèches ou ZQSD / WASD · B pour reculer après arrêt · F et E pour les clignotants · C pour la vue · 1, 2, 3 pour la qualité · Espace pour la pause · H pour l’interface · R pour le dépannage.</p>",
      );
    case "loading":
      return wrap(
        header("Alpes", "Préparation de la route…") + btn("home", "Accueil"),
      );
    case "error":
      return wrap(
        header("WebGL 2", "Rendu indisponible") +
          "<p>Vérifie l’accélération graphique de ton navigateur puis réessaie.</p>" +
          btn("home", "Accueil"),
      );
    case "activity":
      return exercise(c);
    case "station":
      return wrap(
        header("Créatif", c.stage ? "Pause à la station" : "Au dépôt") +
          '<div class="row">' +
          btn("optional", "Faire l’exercice") +
          btn("go", "Rouler", "primary") +
          "</div>",
      );
    case "reserve":
      return wrap(
        header("Réservoir", "Dépannage gratuit") +
          btn("safe", "Recevoir une réserve", "primary"),
      );
    case "done":
      return wrap(
        header(
          "Étape " + (c.stage + 1) + " / 3",
          c.q.help || c.q.tries || c.q.opHelp || c.q.opErrors
            ? "Bravo pour tes efforts !"
            : "Bien joué !",
        ) +
          '<p class="prompt">' +
          esc(c.q.reponse) +
          "</p>" +
          (c.q.help || c.q.opHelp
            ? "<p>Tu as réussi avec un indice.</p>"
            : "") +
          "<p>" +
          (c.stage
            ? "Plein gratuit à cette aire."
            : "Les livres sont chargés.") +
          "</p>" +
          btn("go", "Reprendre la route →", "primary wide") +
          btn("pause", "Pause", "quiet"),
      );
    case "drive":
      return hud(d);
    case "arrival":
      return (
        '<div class="arrive">Bibliothèque de ' +
        cities[+(c.dir > 0)] +
        " " +
        btn("finish", "Passer →") +
        "</div>"
      );
    case "card":
      return wrap(
        '<div class="post"><small>COURRIER DES ALPES</small><h1>' +
          cities[+(c.dir > 0)] +
          '</h1><div class="seal">✓</div></div><h2>Livraison réussie !</h2><p>' +
          (free
            ? "Voyage libre terminé."
            : "Carte dans ton album · +100 crédits") +
          '</p><div class="row">' +
          btn("return", "Trajet retour", "primary") +
          btn("garage", "Garage") +
          btn("home", "Accueil") +
          "</div>",
        "card",
      );
  }
}
