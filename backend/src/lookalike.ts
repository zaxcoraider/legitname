// Lookalike detection for Agent ID handles (a–z, 0–9 only).
// Idea: reduce a name to a "skeleton" that ignores the tricks scammers use
// (look-alike characters, padding words like "official"/"support", extra digits),
// then compare skeletons. Kept deliberately simple and explainable.

const CHAR_MAP: Record<string, string> = {
  "0": "o", "1": "l", "i": "l", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g", "2": "z",
};

const MULTI: [RegExp, string][] = [
  [/rn/g, "m"],
  [/vv/g, "w"],
  [/cl/g, "d"],
];

// Words scammers glue on to look official. Longest first so "helpdesk" wins over "help".
const PADDING = [
  "helpdesk", "official", "support", "service", "customer", "verify", "security", "global",
  "admin", "team", "real", "help", "care", "desk", "the", "app", "bot", "dao", "hq", "io", "ai",
].sort((a, b) => b.length - a.length);

/** The comparable core of a handle. */
export function skeleton(handle: string): string {
  let s = handle.toLowerCase().replace(/[^a-z0-9]/g, "");
  s = s.replace(/\d+$/, ""); // trailing digits: bob123 -> bob
  for (const w of PADDING) {
    if (s.length > w.length + 2 && s.startsWith(w)) s = s.slice(w.length);
    if (s.length > w.length + 2 && s.endsWith(w)) s = s.slice(0, -w.length);
  }
  s = [...s].map((c) => CHAR_MAP[c] ?? c).join("");
  for (const [re, to] of MULTI) s = s.replace(re, to);
  s = s.replace(/(.)\1+/g, "$1"); // doubled letters: leggitname -> legitname
  return s;
}

/** Edit distance with early exit when it exceeds `max`. */
export function distance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length]!;
}

/**
 * Does `candidate` look like `protectedName` (and isn't it)?
 * Same skeleton = lookalike. For longer names, one edit on the skeleton also counts.
 */
export function looksLike(candidate: string, protectedName: string): boolean {
  if (candidate === protectedName) return false;
  const a = skeleton(candidate);
  const b = skeleton(protectedName);
  if (b.length < 4) return a === b; // very short names: exact skeleton only, else too noisy
  if (a === b) return true;
  return b.length >= 6 && distance(a, b, 1) <= 1;
}

/** First protected name that `candidate` imitates, if any. */
export function findImitated(candidate: string, protectedNames: Iterable<string>): string | null {
  for (const p of protectedNames) if (looksLike(candidate, p)) return p;
  return null;
}
