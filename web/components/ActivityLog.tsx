"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { API_URL } from "../lib/config";

type Ev = { kind: "verified" | "panic" | "lookalike"; detail: string; at: number };

const ago = (t: number) => {
  const s = Math.max(0, Math.floor(Date.now() / 1000) - t);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
const label = (e: Ev) =>
  e.kind === "verified" ? `an Agent ID holder verified ${e.detail === "web" ? "a website" : e.detail}`
  : e.kind === "panic" ? "an Agent ID holder raised the panic flag"
  : "a lookalike of a verified project was flagged";

/** Anonymous live feed of on-chain activity (no names, no addresses). */
export function ActivityLog() {
  const [evs, setEvs] = useState<Ev[] | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => fetch(`${API_URL}/activity`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (alive && j) setEvs(j); }).catch(() => {});
    void load();
    const a = setInterval(load, 10_000);
    const b = setInterval(() => tick((n) => n + 1), 1000);
    return () => { alive = false; clearInterval(a); clearInterval(b); };
  }, []);
  if (!evs || evs.length === 0) return null;
  return (
    <div className="term log">
      <div className="term-bar" aria-hidden="true"><i /><i /><i /><span>legitname: activity</span><span className="right live"><span className="dot" />live</span></div>
      <ul className="term-body log-list" aria-live="polite">
        <AnimatePresence initial={false}>
          {evs.slice(0, 6).map((e) => (
            <motion.li
              key={`${e.kind}-${e.at}-${e.detail}`}
              layout
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className={`log-${e.kind}`}
            >
              <span className="t">{ago(e.at)}</span>
              <span className="m">{label(e)}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
