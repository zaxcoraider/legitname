// Shared look for social preview cards (rendered by next/og).
export const OG_SIZE = { width: 1200, height: 630 };

export function OgFrame({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
      padding: 64, background: "#070707", color: "#ecebe6", fontFamily: "monospace",
      backgroundImage: "radial-gradient(900px 500px at 10% 0%, rgba(255,216,77,0.16), transparent 60%), linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
      backgroundSize: "100% 100%, 48px 48px, 48px 48px",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 34, fontWeight: 700 }}>
        <svg width="56" height="56" viewBox="0 0 160 160"><path d="M10 70 L18 60 H26 V110 H18 L10 100 Z M150 70 L142 60 H134 V110 H142 L150 100 Z" fill="#ffd84d" /><line x1="80" y1="34" x2="80" y2="16" stroke="#ffd84d" strokeWidth="4" /><circle cx="80" cy="12" r="6" fill="#ffd84d" /><path d="M42 30 H118 Q136 30 140 48 L144 96 Q144 124 116 130 H44 Q16 124 16 96 L20 48 Q24 30 42 30 Z" fill="#16150f" stroke="#ffd84d" strokeWidth="5" /><rect x="34" y="54" width="92" height="38" rx="19" fill="#000" stroke="#ffd84d" strokeWidth="3" /><rect x="51" y="64" width="22" height="17" rx="8.5" fill="#ffd84d" /><rect x="87" y="64" width="22" height="17" rx="8.5" fill="#ffd84d" /></svg>
        <span>legit<span style={{ color: "#ffd84d" }}>name</span></span>
      </div>
      {children}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#9a978c" }}>
        <span>verification for Agent ID · BNB Chain</span>
        <span style={{ color: "#ffd84d" }}>legitname.xyz</span>
      </div>
    </div>
  );
}
