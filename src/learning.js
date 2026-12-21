import "./v4/progression.js";
import "./v4/arith.js";
import "./v4/problems.js";
import { random } from "./route.mjs";
import examples from "../design/exemples.json" with { type: "json" };
export const { Progress: P, Arith: A, Problems: B } = globalThis.ERM2V4;
export const tracks = {
  addition: "add",
  soustraction: "sub",
  probleme: "prob",
};
export const newSchool = () => ({
  math: "CE1",
  reading: "CE1",
  max: 10,
  focus: "auto",
  text: "auto",
  cp: P.defaultSkills(),
  ce: P.defaultSkills(),
  literacy: {
    CP: { lecture: [], comprehension: [] },
    CE1: { lecture: [], comprehension: [] },
  },
});
export const skills = (school, grade = school.math) =>
  grade === "CE1" ? school.ce : school.cp;
const words = [
  ["lac", "livre", "pont", "route"],
  ["pont", "parc", "train", "lac"],
  ["car", "col", "pont", "bus"],
  ["gare", "garage", "carte", "livre"],
  ["tram", "tunnel", "garage", "parc"],
];
const readings = [
  ["Quel mot complète « La voiture … » ?", "roule", "roulent", "rouler"],
  ["Complète « Ils … des livres. »", "lisent", "lit", "lisons"],
  ["Complète « Les livres … ici. »", "sont", "est", "sommes"],
  ["Complète « Nous … à Zurich. »", "allons", "va", "vont"],
];
export function generate(d, c, seed) {
  const { school: o } = d,
    stage = c.stage,
    r = random(seed),
    pick = (a) => a[Math.floor(r() * a.length)];
  const niveau = stage === 1 ? o.reading : o.math;
  const piste =
    stage === 0
      ? o.focus === "auto"
        ? c.dir === 1
          ? "addition"
          : "soustraction"
        : o.focus
      : stage === 2
        ? "probleme"
        : o.text === "auto"
          ? c.dir > 0
            ? "lecture"
            : "comprehension"
          : o.text;
  const sk = skills(o, niveau),
    track = tracks[piste],
    pos = sk.tracks[track]?.pos;
  const q = {
    id: c.id + "-" + stage,
    seed,
    piste,
    niveau,
    pos,
    tries: 0,
    help: 0,
    input: "",
    opErrors: 0,
  };
  const sample = examples.find((x) => x.piste === piste && x.niveau === niveau);
  if (!track) {
    if (seed % 4 === 0)
      Object.assign(q, {
        enonce: sample.enonce,
        indice: sample.indice,
        reponse: sample.reponse,
        choix: [...sample.choix],
      });
    else if (piste === "lecture") {
      if (niveau === "CP") {
        let [word, ...choix] = pick(words);
        Object.assign(q, {
          enonce: "Quel mot commence comme « " + word + " » ?",
          choix,
          reponse: choix[0],
          indice: "Regarde la lettre « " + word[0] + " ».",
        });
      } else {
        let [enonce, ...choix] = pick(readings);
        Object.assign(q, {
          enonce,
          choix,
          reponse: choix[0],
          indice: "Repère qui fait l’action.",
        });
      }
    } else {
      let name = pick(["Mila", "Lou", "Sami", "Noé"]),
        choix =
          niveau === "CP"
            ? ["au parc", "au lac", "au pont"]
            : ["avant le pont", "après le pont", "sur le pont"];
      q.reponse = pick(choix);
      q.choix = choix;
      q.enonce =
        niveau === "CP"
          ? name + " va " + q.reponse + ". Où va " + name + " ?"
          : name +
            " tourne " +
            q.reponse +
            " pour livrer les livres. Où tourne " +
            name +
            " ?";
      q.indice = "Relis les mots qui indiquent le lieu.";
    }
    for (let i = 2; i >= 1; i--) {
      let j = Math.floor(r() * (i + 1));
      [q.choix[i], q.choix[j]] = [q.choix[j], q.choix[i]];
    }
    return q;
  }
  let op = track === "prob" ? (c.dir === 1 ? "sub" : "add") : track,
    a,
    b;
  if (niveau === "CP") {
    const total = 2 + Math.floor(r() * (o.max - 1));
    b = 1 + Math.floor(r() * (total - 1));
    a = op === "sub" ? total : total - b;
  } else {
    const num = A.make(op, sk.tracks[op].pos, r, []);
    a = num.a;
    b = num.b;
    if (track === "prob" && pos > 0) {
      const pb = B.make(sk, r, { op, pos });
      if (pb.situation === "retirer" || pb.situation === "reunir") {
        a = pb.a;
        b = pb.b;
        q.enonce = pb.text;
      }
    }
  }
  q.a = a;
  q.b = b;
  q.op = op;
  q.reponse = String(op === "add" ? a + b : a - b);
  q.enonce ??=
    op === "add"
      ? pick([
          "Le coffre contient " +
            a +
            " livres. On en ajoute " +
            b +
            ". Combien en tout ?",
          "On charge " + a + " albums et " + b + " romans. Combien de livres ?",
        ])
      : pick([
          "On a " +
            a +
            " livres. On en dépose " +
            b +
            ". Combien en reste-t-il ?",
          "Le dépôt a " +
            a +
            " livres. On en prend " +
            b +
            ". Combien en reste-t-il au dépôt ?",
        ]);
  if (track === "prob") q.operation = op === "add" ? "+" : "-";
  q.indice =
    op === "add"
      ? "Réunis les deux groupes de livres."
      : "Retire les livres qui partent.";
  if (
    String(a) === sample.enonce.match(/\d+/)?.[0] &&
    sample.enonce.includes(" " + b + " ") &&
    sample.reponse === q.reponse
  )
    q.indice = sample.indice;
  return q;
}
export function question(d, c) {
  c.q = generate(d, c, crypto.getRandomValues(new Uint32Array(1))[0]);
}
export function record(o, q) {
  const sk = skills(o, q.niveau),
    key = tracks[q.piste];
  const result = q.help || q.tries || q.listened ? "H" : "F";
  if (!key) {
    const list = o.literacy[q.niveau][q.piste];
    list.push(result);
    if (list.length > 40) list.shift();
    return;
  }
  // A Mentor edit during a suspended activity cannot validate a different level.
  if (sk.tracks[key].pos !== q.pos) return;
  P.recordMain(sk, key, key === "prob" ? q.understood : result, {
    errors: key === "prob" ? q.opErrors : q.tries,
    manip: q.help >= 2,
  });
  if (key === "prob")
    P.recordCalc(sk, q.op, result, {
      errors: q.tries,
      classIdx: A.classOf(Math.max(q.a, q.b, +q.reponse)),
    });
}
export function answer(q, str) {
  q.error = false;
  if (q.operation && !q.understood) {
    if (str !== q.operation) {
      q.opErrors++;
      q.error = true;
    } else {
      q.understood = q.opErrors || q.help ? "H" : "F";
      q.input = "";
      q.opHelp = q.help;
      q.help = 0;
    }
    return false;
  }
  if (str !== q.reponse) {
    q.tries++;
    q.error = true;
    q.input = "";
    return false;
  }
  return true;
}
