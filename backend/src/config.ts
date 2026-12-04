// All settings come from environment variables (root .env). Nothing secret is hardcoded.
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

/** Load KEY=VALUE lines from the repo-root .env into process.env (without overriding). */
export function loadDotEnv(path = resolve(import.meta.dirname, "../../.env")): void {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trimStart().startsWith("#")) continue;
    const [, k, v] = m;
    if (k && v !== undefined && process.env[k] === undefined) process.env[k] = v;
  }
}

export interface Config {
  rpcUrl: string;
  chainId: number;
  registry: `0x${string}`;
  agentId: `0x${string}`;
  verifierKey: `0x${string}` | undefined;
  telegramToken: string | undefined;
  dbPath: string;
  startBlock: bigint | undefined;
  apiPort: number;
  confirmations: bigint;
  pollMs: number;
  sessionMinutes: number;
}

const req = (k: string): string => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env ${k}`);
  return v;
};

export function readConfig(): Config {
  return {
    rpcUrl: process.env.BSC_RPC_URL ?? "https://bsc-rpc.publicnode.com",
    chainId: Number(process.env.CHAIN_ID ?? 56),
    registry: req("REGISTRY_ADDRESS") as `0x${string}`,
    agentId: (process.env.AGENT_ID_ADDRESS ??
      "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F") as `0x${string}`,
    verifierKey: (process.env.VERIFIER_PRIVATE_KEY || undefined) as `0x${string}` | undefined,
    telegramToken: process.env.TELEGRAM_BOT_TOKEN || undefined,
    dbPath: process.env.DB_PATH ?? resolve(import.meta.dirname, "../data/legitname.db"),
    startBlock: process.env.START_BLOCK ? BigInt(process.env.START_BLOCK) : undefined,
    apiPort: Number(process.env.API_PORT ?? 8787),
    confirmations: BigInt(process.env.CONFIRMATIONS ?? 5),
    pollMs: Number(process.env.POLL_MS ?? 3000),
    sessionMinutes: Number(process.env.SESSION_MINUTES ?? 30),
  };
}
