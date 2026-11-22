"use client";

import { useId } from "react";

export type Mood = "normal" | "happy" | "suspicious" | "alarmed";

const EYE: Record<Mood, string> = { normal: "#ffd84d", happy: "#3dff9a", suspicious: "#ff8a3d", alarmed: "#ff4d5e" };

/**
 * Scout, legitname's inspector bot. Eye colour = the verdict.
 * `detail={false}` is the simplified version for tiny sizes (header, favicon).
 */
export function Scout({ mood = "normal", size = 160, animated = true, detail = true, className, title, look }: {
  mood?: Mood; size?: number; animated?: boolean; detail?: boolean; className?: string; title?: string;
  /** Eye offset in px (each axis about -7..7): where Scout is looking. */
  look?: { x: number; y: number };
}) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, "");
  const eye = EYE[mood];
  const id = (n: string) => `${n}${u}`;
  const url = (n: string) => `url(#${id(n)})`;

  let eyes: React.ReactNode;
  if (mood === "happy") {
    eyes = (
      <g className="sc-eyes" filter={url("glow")} fill="none" stroke={eye} strokeWidth={5} strokeLinecap="round">
        <path d="M52 77 Q62 62 72 77" /><path d="M88 77 Q98 62 108 77" />
      </g>
    );
  } else if (mood === "suspicious") {
    eyes = (
      <g className="sc-eyes" filter={url("glow")} fill={eye}>
        <rect x={51} y={69} width={22} height={7} rx={3.5} transform="rotate(6 62 72)" />
        <rect x={87} y={66} width={22} height={12} rx={6} />
      </g>
    );
  } else if (mood === "alarmed") {
    eyes = (
      <>
        <g className="sc-eyes" filter={url("glow")} fill={eye}><circle cx={62} cy={73} r={9.5} /><circle cx={98} cy={73} r={9.5} /></g>
        <g fill="#000"><circle cx={62} cy={73} r={3.2} /><circle cx={98} cy={73} r={3.2} /></g>
      </>
    );
  } else {
    eyes = (
      <>
        <g className="sc-eyes" filter={url("glow")} fill={eye}>
          <rect x={51} y={64} width={22} height={17} rx={8.5} /><rect x={87} y={64} width={22} height={17} rx={8.5} />
        </g>
        <g fill="#fff" fillOpacity={0.85}><rect x={55} y={67} width={6} height={4} rx={2} /><rect x={91} y={67} width={6} height={4} rx={2} /></g>
      </>
    );
  }

  return (
    <svg
      viewBox="0 0 160 160"
      width={size}
      height={size}
      className={`scout${animated ? " scout-anim" : ""}${className ? ` ${className}` : ""}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3b0" /><stop offset=".45" stopColor="#ffd84d" /><stop offset="1" stopColor="#b8860b" />
        </linearGradient>
        <linearGradient id={id("shell")} x1="0" y1="0" x2=".3" y2="1">
          <stop offset="0" stopColor="#34312a" /><stop offset=".55" stopColor="#16150f" /><stop offset="1" stopColor="#0a0a08" />
        </linearGradient>
        <linearGradient id={id("visor")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14130f" /><stop offset="1" stopColor="#000" /></linearGradient>
        <radialGradient id={id("halo")}><stop offset="0" stopColor={eye} stopOpacity={0.28} /><stop offset="1" stopColor={eye} stopOpacity={0} /></radialGradient>
        <filter id={id("glow")} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation={2.6} result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <clipPath id={id("vclip")}><rect x={34} y={54} width={92} height={38} rx={19} /></clipPath>
      </defs>

      {detail && <circle cx={80} cy={82} r={74} fill={url("halo")} />}
      <line x1={80} y1={34} x2={80} y2={16} stroke={url("gold")} strokeWidth={3} strokeLinecap="round" />
      <ellipse cx={80} cy={16} rx={10} ry={3.2} fill="none" stroke={url("gold")} strokeWidth={1.8} />
      <circle className="sc-orb" cx={80} cy={12} r={5} fill={eye} filter={url("glow")} />
      <path d="M10 70 L18 60 H26 V110 H18 L10 100 Z" fill={url("gold")} />
      <path d="M150 70 L142 60 H134 V110 H142 L150 100 Z" fill={url("gold")} />
      <path d="M15 72 v26 M145 72 v26" stroke="#0a0a08" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
      <path d="M42 30 H118 Q136 30 140 48 L144 96 Q144 124 116 130 H44 Q16 124 16 96 L20 48 Q24 30 42 30 Z"
        fill={url("shell")} stroke={url("gold")} strokeWidth={3.2} strokeLinejoin="round" />
      {detail && (
        <>
          <path d="M30 46 Q80 34 130 46" fill="none" stroke={url("gold")} strokeOpacity={0.45} strokeWidth={1.6} />
          <path d="M66 37 h28" stroke={url("gold")} strokeWidth={3} strokeLinecap="round" />
          <path d="M28 104 Q80 118 132 104" fill="none" stroke="#4a463a" strokeWidth={1.6} />
          <g fill={eye} filter={url("glow")}>
            <circle cx={66} cy={110} r={2.2} opacity={0.45} /><circle cx={73} cy={111.5} r={2.4} opacity={0.8} />
            <circle cx={80} cy={112} r={2.6} /><circle cx={87} cy={111.5} r={2.4} opacity={0.8} /><circle cx={94} cy={110} r={2.2} opacity={0.45} />
          </g>
          <circle cx={30} cy={84} r={1.8} fill={eye} opacity={0.7} /><circle cx={130} cy={84} r={1.8} fill={eye} opacity={0.7} />
        </>
      )}
      <rect x={34} y={54} width={92} height={38} rx={19} fill={url("visor")} stroke={url("gold")} strokeWidth={2} />
      <g clipPath={url("vclip")}>
        <g style={{ transform: `translate(${look?.x ?? 0}px, ${look?.y ?? 0}px)`, transition: "transform 120ms ease-out" }}>{eyes}</g>
        <rect className="sc-scan" x={34} y={72} width={92} height={2} fill={eye} opacity={0.55} />
        <path d="M40 56 L58 56 L44 90 L34 90 Z" fill="#fff" opacity={0.06} />
      </g>
      {detail && (
        <>
          <path d="M58 128 H102 L96 142 Q80 147 64 142 Z" fill={url("shell")} stroke={url("gold")} strokeWidth={2.2} strokeLinejoin="round" />
          <circle cx={80} cy={136} r={6.5} fill={url("gold")} />
          <path d="M76.6 136.2 l2.4 2.4 4.6-5" fill="none" stroke="#0a0a08" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
