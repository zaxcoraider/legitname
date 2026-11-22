// Optional sound effects, synthesised with Web Audio (no files). Off by default.
import type { Mood } from "../components/Scout";

const KEY = "ln-sound";
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
export function setSound(on: boolean) {
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* storage blocked: stays off next visit */ }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain = 0.12) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.05);
}

/** A short stamp "thunk" plus a mood-specific cue. */
export function playVerdict(mood: Mood) {
  if (!soundOn()) return;
  try {
    ctx ??= new AudioContext();
    tone(90, 0, 0.18, "sine", 0.25); // thunk
    if (mood === "happy") { tone(660, 0.08, 0.14, "triangle"); tone(990, 0.18, 0.22, "triangle"); }
    else if (mood === "alarmed") { tone(220, 0.08, 0.16, "square", 0.06); tone(180, 0.26, 0.2, "square", 0.06); }
    else if (mood === "suspicious") { tone(440, 0.08, 0.12, "triangle"); tone(415, 0.2, 0.18, "triangle"); }
  } catch { /* audio unavailable */ }
}
