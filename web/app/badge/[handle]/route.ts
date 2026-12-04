// Embeddable SVG badge: <img src="https://legitname.xyz/badge/yourname.ai">
type Profile = { status: string; panic?: unknown; lookalikeOf?: string | null };

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET(_req: Request, { params }: { params: Promise<{ handle: string }> }) {
  const h = decodeURIComponent((await params).handle).toLowerCase().replace(/\.ai$/, "").replace(/[^a-z0-9]/g, "").slice(0, 20);
  let p: Profile | null = null;
  try {
    const base = process.env.BACKEND_URL;
    if (base) p = (await (await fetch(`${base}/profile/${h}`, { next: { revalidate: 300 } })).json()) as Profile;
  } catch { p = null; }
  const [label, color] = p?.panic ? ["compromised", "#ff4d5e"]
    : p?.lookalikeOf ? ["lookalike", "#ff8a3d"]
    : p?.status === "verified" ? ["verified", "#3dff9a"]
    : ["not verified", "#9a978c"];
  const left = `legitname`;
  const mid = `${h}.ai`;
  const w1 = 86, w2 = Math.max(70, mid.length * 7.4 + 20), w3 = label.length * 7.4 + 22;
  const W = w1 + w2 + w3;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="24" role="img" aria-label="${esc(mid)}: ${label} on legitname">
<rect width="${W}" height="24" rx="5" fill="#070707"/><rect x="0.5" y="0.5" width="${W - 1}" height="23" rx="4.5" fill="none" stroke="#3a3830"/>
<g font-family="ui-monospace,Menlo,monospace" font-size="12">
<text x="10" y="16" fill="#ffd84d" font-weight="700">✓ ${left}</text>
<text x="${w1 + 8}" y="16" fill="#ecebe6">${esc(mid)}</text>
<rect x="${w1 + w2}" y="3" width="${w3 - 4}" height="18" rx="3" fill="${color}" fill-opacity="0.14" stroke="${color}"/>
<text x="${w1 + w2 + 9}" y="16" fill="${color}" font-weight="700">${label}</text></g></svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=300" } });
}
