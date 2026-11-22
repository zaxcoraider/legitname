// Proof-code amounts. A code is a tiny BNB amount, 0.000100–0.000999 BNB in steps of 0.000001.
// The contract reserves PANIC (0.000666) and CLEAR (0.000222), so those are never handed out.
import { randomInt } from "node:crypto";

export const MICRO = 10n ** 12n; // 0.000001 BNB in wei
export const PANIC_CODE = 666n * MICRO;
export const CLEAR_CODE = 222n * MICRO;
export const MIN_CODE = 100n;
export const MAX_CODE = 999n;

const RESERVED = new Set([PANIC_CODE, CLEAR_CODE]);

/** Pick a random free code (in wei) that isn't in `inUse`. Throws if none are left. */
export function allocateCode(inUse: Set<bigint>): bigint {
  const free: bigint[] = [];
  for (let n = MIN_CODE; n <= MAX_CODE; n++) {
    const wei = n * MICRO;
    if (!RESERVED.has(wei) && !inUse.has(wei)) free.push(wei);
  }
  if (free.length === 0) throw new Error("No free proof codes right now, try again in a few minutes");
  return free[randomInt(free.length)]!;
}

/** 137000000000000n -> "0.000137" */
export function formatBnb(wei: bigint): string {
  const whole = wei / 10n ** 18n;
  const frac = (wei % 10n ** 18n).toString().padStart(18, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}
