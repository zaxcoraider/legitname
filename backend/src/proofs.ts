// Account-side proofs. The user places `proofText` somewhere only the account owner can.
import { resolveTxt } from "node:dns/promises";
import type { Platform } from "./links.js";

export const proofText = (handle: string, token: string) => `legitname-verify=${handle}.ai:${token}`;

export interface Proofs {
  /** True when `proofText` is visibly published by the account. Telegram never needs this. */
  check(platform: Platform, accountId: string, text: string): Promise<boolean>;
}

const UA = { "user-agent": "legitname-verifier" };

async function fetchText(url: string, maxBytes = 20_000): Promise<string | null> {
  try {
    const r = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const t = await r.text();
    return t.slice(0, maxBytes);
  } catch {
    return null;
  }
}

export const liveProofs: Proofs = {
  async check(platform, accountId, text) {
    switch (platform) {
      case "telegram":
        return true; // proven by the user messaging our bot from that account
      case "github": {
        // A public gist by that user containing the proof text.
        const list = await fetchText(`https://api.github.com/users/${encodeURIComponent(accountId)}/gists?per_page=10`, 200_000);
        if (!list) return false;
        let gists: { description?: string; owner?: { login?: string }; files?: Record<string, { raw_url?: string; size?: number }> }[];
        try { gists = JSON.parse(list); } catch { return false; }
        for (const g of gists) {
          if (g.owner?.login?.toLowerCase() !== accountId) continue;
          if (g.description?.includes(text)) return true;
          for (const f of Object.values(g.files ?? {})) {
            if (!f.raw_url || (f.size ?? 0) > 20_000) continue;
            if (!f.raw_url.startsWith("https://gist.githubusercontent.com/")) continue;
            if ((await fetchText(f.raw_url))?.includes(text)) return true;
          }
        }
        return false;
      }
      case "web": {
        try {
          const recs = await resolveTxt(accountId);
          if (recs.some((parts) => parts.join("").trim() === text)) return true;
        } catch { /* no TXT records */ }
        const body = await fetchText(`https://${accountId}/.well-known/legitname.txt`);
        return body?.split(/\r?\n/).some((l) => l.trim() === text) ?? false;
      }
      case "x":
        return false; // TODO: no reliable free check yet (see private/kb/11)
    }
  },
};
