"use client";

import { useReducedMotion } from "motion/react";

const NODES = [
  { t: "You", s: "Agentic Wallet", icon: "phone" },
  { t: "legitname contract", s: "BNB Chain", icon: "chain" },
  { t: "@legitnamebot", s: "checks the code", icon: "bot" },
  { t: "Verified", s: "on-chain, for everyone", icon: "check" },
] as const;
const EDGES = ["tiny BNB send", "Ping event", "setLink"];

function Icon({ k }: { k: (typeof NODES)[number]["icon"] }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (k === "phone") return <g {...p}><rect x="-9" y="-14" width="18" height="28" rx="4" /><path d="M-3 10h6" /></g>;
  if (k === "chain") return <g {...p}><path d="M0 -13l11 6v13l-11 6-11-6v-13z" /><path d="M-11 -7l11 6 11-6M0 -1v13" /></g>;
  if (k === "bot") return <g {...p}><rect x="-12" y="-9" width="24" height="19" rx="6" /><path d="M0 -9v-5" /><circle cx="-4.5" cy="0" r="1.6" fill="currentColor" /><circle cx="4.5" cy="0" r="1.6" fill="currentColor" /></g>;
  return <g {...p}><path d="M-9 0l6 6 12-13" strokeWidth={3} /></g>;
}

/** Animated flow: data packets travel from your phone to a verified badge. */
export function HowItWorks() {
  const reduce = useReducedMotion();
  const W = 900, y = 70, xs = [90, 340, 590, 820];
  return (
    <figure className="flow" aria-label="How it works: you send a tiny amount from your Agentic Wallet, the legitname contract on BNB Chain records it, the bot checks the code and writes your verified link on-chain.">
      <svg viewBox={`0 0 ${W} 170`} className="flow-h" aria-hidden="true">
        {xs.slice(0, -1).map((x, i) => {
          const d = `M${x + 38} ${y} L${xs[i + 1]! - 38} ${y}`;
          return (
            <g key={i}>
              <path d={d} className="flow-line" />
              <text x={(x + xs[i + 1]!) / 2} y={y - 14} className="flow-edge">{EDGES[i]}</text>
              {!reduce && (
                <circle r="4.5" className="flow-packet">
                  <animateMotion dur="2.4s" repeatCount="indefinite" begin={`${i * 0.8}s`} path={d} />
                  <animate attributeName="opacity" values="0;1;1;0" dur="2.4s" repeatCount="indefinite" begin={`${i * 0.8}s`} />
                </circle>
              )}
            </g>
          );
        })}
        {NODES.map((n, i) => (
          <g key={n.t} transform={`translate(${xs[i]} ${y})`} className={`flow-node${i === 3 ? " ok" : ""}`}>
            <circle r="34" />
            <Icon k={n.icon} />
            <text y="58" className="flow-t">{n.t}</text>
            <text y="78" className="flow-s">{n.s}</text>
          </g>
        ))}
      </svg>
    </figure>
  );
}
