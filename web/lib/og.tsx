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
        <svg width="44" height="44" viewBox="0 0 22 22"><rect x="1.5" y="1.5" width="19" height="19" rx="4" fill="none" stroke="#ffd84d" strokeWidth="2" /><path d="M6.5 11.2l3 3 6-6.4" fill="none" stroke="#ffd84d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        legitname
      </div>
      {children}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#9a978c" }}>
        <span>verification for Agent ID · BNB Chain</span>
        <span style={{ color: "#ffd84d" }}>legitname.app</span>
      </div>
    </div>
  );
}
