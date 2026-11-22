// Account normalization + link keys. Must match LegitnameRegistry.computeLinkKey:
// keccak256(utf8("<platform>:<accountId>")).
import { keccak256, toBytes } from "viem";

export const PLATFORMS = ["telegram", "github", "web", "x", "tgbot"] as const;
export type Platform = (typeof PLATFORMS)[number];

export function isPlatform(p: string): p is Platform {
  return (PLATFORMS as readonly string[]).includes(p);
}

/** Normalize the account id per platform. Telegram uses the numeric user id (usernames change). */
export function normalizeAccount(platform: Platform, raw: string): string {
  let v = raw.trim().toLowerCase();
  switch (platform) {
    case "telegram":
      if (!/^\d{1,20}$/.test(v)) throw new Error("Telegram id must be numeric");
      return v;
    case "github":
    case "x":
      v = v.replace(/^@/, "").replace(/^https?:\/\/(www\.)?(github\.com|x\.com|twitter\.com)\//, "");
      v = v.split(/[/?#]/)[0] ?? "";
      if (!/^[a-z0-9_-]{1,39}$/.test(v)) throw new Error(`Invalid ${platform} username`);
      return v;
    case "tgbot": {
      v = v.replace(/^@/, "").replace(/^https?:\/\//, "").replace(/^(t\.me|telegram\.me)\//, "");
      v = v.split(/[/?#]/)[0] ?? "";
      if (!/^[a-z][a-z0-9_]{3,30}bot$/.test(v)) throw new Error("Invalid Telegram bot username (it must end in 'bot')");
      return v;
    }
    case "web": {
      v = v.replace(/^https?:\/\//, "").split(/[/?#]/)[0] ?? "";
      v = v.replace(/^www\./, "").replace(/\.$/, "");
      if (!/^(?=.{3,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/.test(v)) throw new Error("Invalid domain");
      return v;
    }
  }
}

export function linkKey(platform: Platform, normalizedId: string): `0x${string}` {
  return keccak256(toBytes(`${platform}:${normalizedId}`));
}

/** Agent ID handles: 3–20 lowercase letters/digits (the contract's rule). Accepts "bob.ai". */
export function normalizeHandle(raw: string): string | null {
  const h = raw.trim().toLowerCase().replace(/^@/, "").replace(/\.ai$/, "");
  return /^[a-z0-9]{3,20}$/.test(h) ? h : null;
}
