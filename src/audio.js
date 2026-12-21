import { tunnel, fleet, bay } from "./route.mjs";
let ctx,
  master,
  motor,
  amp,
  road,
  rain,
  radio,
  voices = [],
  speaking = false,
  utterance;
const speech = globalThis.speechSynthesis;
function list() {
  voices = (speech?.getVoices() || []).filter(
    (v) => v.localService && /^fr([-_]|$)/i.test(v.lang),
  );
}
list();
speech?.addEventListener("voiceschanged", list);
export const hasVoice = () => voices.length > 0;
export function unlock() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return;
  }
  if (!window.AudioContext) return;
  ctx = new AudioContext();
  const gain = (target) => {
    let g = ctx.createGain();
    g.gain.value = 0;
    g.connect(target);
    return g;
  };
  master = gain(ctx.destination);
  amp = gain(master);
  radio = gain(master);
  motor = ctx.createOscillator();
  motor.type = "triangle";
  motor.connect(amp);
  motor.start();
  function noise(f) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    let a = b.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(),
      g = gain(master),
      filter = ctx.createBiquadFilter();
    n.buffer = b;
    n.loop = true;
    filter.frequency.value = f;
    n.connect(filter);
    filter.connect(g);
    n.start();
    return g;
  }
  road = noise(650);
  rain = noise(3200);
  const echo = ctx.createDelay(),
    send = gain(master);
  echo.delayTime.value = 0.143;
  amp.connect(echo);
  echo.connect(send);
  amp.echo = send;
  let beat = 0;
  setInterval(() => {
    if (
      !ctx ||
      ctx.state !== "running" ||
      radio.gain.value < 0.001 ||
      master.gain.value < 0.001
    )
      return;
    const note = ctx.createOscillator(),
      env = gain(radio),
      t = ctx.currentTime;
    note.frequency.value =
      220 *
      2 **
        ([0, 7, 12, 16, 14, 7, 9, 4, -3, 4, 9, 12, 11, 7, 2, 4][beat++ % 16] /
          12);
    note.connect(env);
    env.gain.setTargetAtTime(0.17, t, 0.029);
    env.gain.setTargetAtTime(0, t + 0.21, 0.13);
    note.start();
    note.stop(t + 0.8);
  }, 365);
}
export function audio(p, c, on) {
  if (!ctx) return;
  const set = (g, v) => g.gain.setTargetAtTime(v, ctx.currentTime, 0.055);
  set(master, p.sound && on ? (speaking ? 0.12 : 0.5) : 0);
  set(radio, p.music ? p.radio : 0);
  const v = Math.abs(c?.v || 0),
    running = c?.phase === "drive" && p.engine;
  motor.frequency.setTargetAtTime(
    (c ? fleet[c.vehicle].tone : 50) + v * 2.7,
    ctx.currentTime,
    0.067,
  );
  set(amp, running ? 0.068 + 0.002 * v : 0);
  set(amp.echo, running && tunnel(c.s) ? 0.72 : 0);
  set(road, running ? v * 0.004 * (1 + bay(c.s)) + (c.brake ? 0.09 : 0) : 0);
  set(rain, running && p.rain ? 0.056 : 0);
}
export function stopVoice() {
  if (utterance) {
    utterance = null;
    speech.cancel();
  }
  speaking = false;
}
export function read(text, p, c, done) {
  stopVoice();
  list();
  if (!p.sound || !p.voice || !hasVoice()) return false;
  let u = (utterance = new SpeechSynthesisUtterance(text));
  u.lang = "fr-FR";
  u.voice = voices[0];
  u.rate = 0.88;
  speaking = true;
  audio(p, c, true);
  u.onend = u.onerror = () => {
    if (u === utterance) {
      utterance = null;
      speaking = false;
      done();
    }
  };
  speech.speak(u);
  return true;
}
