// Tiny page-wide event bus so the terminal can talk to Scout (and sounds).
import type { Mood } from "../components/Scout";

export type LnEvent =
  | { type: "verdict"; mood: Mood }
  | { type: "typing"; active: boolean }
  | { type: "spin" };

export const emit = (e: LnEvent) => window.dispatchEvent(new CustomEvent("ln", { detail: e }));
export const on = (fn: (e: LnEvent) => void) => {
  const h = (ev: Event) => fn((ev as CustomEvent<LnEvent>).detail);
  window.addEventListener("ln", h);
  return () => window.removeEventListener("ln", h);
};
