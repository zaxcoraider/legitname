import { ImageResponse } from "next/og";
import { OgFrame, OG_SIZE } from "../../lib/og";

export const alt = "legitname profile";
export const size = OG_SIZE;
export const contentType = "image/png";

type Profile = { status: string; links?: { platform: string; label: string }[]; panic?: unknown; lookalikeOf?: string | null };
const NAMES: Record<string, string> = { telegram: "Telegram", github: "GitHub", web: "Website", x: "X" };

export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const h = decodeURIComponent((await params).handle).toLowerCase().replace(/\.ai$/, "").replace(/[^a-z0-9]/g, "").slice(0, 20);
  let p: Profile | null = null;
  try {
    const base = process.env.BACKEND_URL;
    if (base) p = (await (await fetch(`${base}/profile/${h}`, { next: { revalidate: 300 } })).json()) as Profile;
  } catch { p = null; }

  const v = p?.panic ? { t: "COMPROMISED", c: "#ff4d5e" }
    : p?.lookalikeOf ? { t: "LOOKALIKE", c: "#ff8a3d" }
    : p?.status === "verified" ? { t: "VERIFIED", c: "#3dff9a" }
    : p?.status === "no_such_name" ? { t: "NO SUCH NAME", c: "#ff4d5e" }
    : { t: "CHECK ON LEGITNAME", c: "#ffd84d" };
  const links = (p?.links ?? []).slice(0, 4).map((l) => `${NAMES[l.platform] ?? l.platform} ${l.label}`);

  return new ImageResponse(
    <OgFrame>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 22px", border: `3px solid ${v.c}`, borderRadius: 10, color: v.c, fontSize: 36, fontWeight: 800, letterSpacing: 4, boxShadow: `0 0 60px ${v.c}55` }}>
            <div style={{ width: 16, height: 16, borderRadius: 8, background: v.c }} />{v.t}
          </div>
        </div>
        <div style={{ fontSize: 110, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>{`${h}.ai`}</div>
        <div style={{ fontSize: 30, color: "#9a978c" }}>{links.length ? links.join("  ·  ") : "Verified accounts for this Agent ID"}</div>
      </div>
    </OgFrame>,
    size,
  );
}
