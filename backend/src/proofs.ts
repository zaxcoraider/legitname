// Account-side proofs. The user places `proofText` somewhere only the account owner can.
import { resolveTxt } from "node:dns/promises";
import type { Platform } from "./links.js";

/**
 * The text an account publishes to say "I belong to <handle>.ai". It's the same every time (no random
 * part): the wallet side is proven by the on-chain Ping, and only the account's owner can publish this
 * text, so a nonce adds nothing. A fixed text also survives platform caches and can stay up as a backlink.
 */
export const proofText = (handle: string) => `legitname-verify=${handle}.ai`;

/** True when `blob` contains the proof for exactly this handle (not bob.aix, not notbob.ai). */
export function hasProof(blob: string, proof: string): boolean {
  const esc = proof.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9.-])${esc}(?![a-z0-9])`, "i").test(blob);
}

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

/** X: the proof must be in the account's public bio (read via the public fxtwitter API, no key). */
export function bioHasProof(json: unknown, user: string, text: string): boolean {
  const u = (json as { user?: { screen_name?: string; description?: string } })?.user;
  if (!u || u.screen_name?.toLowerCase() !== user) return false;
  // X turns "name.ai" into a link, so the bio comes back as "legitname-verify=http://name.ai".
  const bio = (u.description ?? "").replace(/=\s*https?:\/\/(www\.)?/gi, "=");
  return hasProof(bio, text);
}

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Telegram bot: the proof must be in the bot's About text (short description), shown on its public t.me page. */
export function tmeAboutHasProof(html: string, bot: string, text: string): boolean {
  const m = html.match(/<meta property="og:description" content="([^"]*)"/);
  const about = m ? decode(m[1]!) : "";
  // Only bot pages have a "Start Bot" button pointing at the bot itself.
  const startBot = new RegExp(`href="tg://resolve\\?domain=${bot}"[^>]*>\\s*Start Bot`, "i").test(html);
  return startBot && hasProof(about, text);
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
          if (g.description && hasProof(g.description, text)) return true;
          for (const f of Object.values(g.files ?? {})) {
            if (!f.raw_url || (f.size ?? 0) > 20_000) continue;
            if (!f.raw_url.startsWith("https://gist.githubusercontent.com/")) continue;
            const body = await fetchText(f.raw_url);
            if (body && hasProof(body, text)) return true;
          }
        }
        return false;
      }
      case "web": {
        try {
          const recs = await resolveTxt(accountId);
          if (recs.some((parts) => hasProof(parts.join("").trim(), text))) return true;
        } catch { /* no TXT records */ }
        const body = await fetchText(`https://${accountId}/.well-known/legitname.txt`);
        return body ? hasProof(body, text) : false;
      }
      case "x": {
        const body = await fetchText(`https://api.fxtwitter.com/${encodeURIComponent(accountId)}`, 100_000);
        if (!body) return false;
        try { return bioHasProof(JSON.parse(body), accountId, text); } catch { return false; }
      }
      case "tgbot": {
        const html = await fetchText(`https://t.me/${encodeURIComponent(accountId)}`, 100_000);
        return html ? tmeAboutHasProof(html, accountId, text) : false;
      }
    }
  },
};
