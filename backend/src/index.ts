// Entry point: API + event poller + Telegram bot.
import type { Hex } from "viem";
import { loadDotEnv, readConfig } from "./config.js";
import { makeChain } from "./chain.js";
import { openDb, Store } from "./db.js";
import { liveProofs } from "./proofs.js";
import { Legitname } from "./service.js";
import { pollOnce, pollClaimsOnce } from "./poller.js";
import { startApi } from "./api.js";
import { makeBot } from "./bot.js";

loadDotEnv();
const cfg = readConfig();
const chain = makeChain({ rpcUrl: cfg.rpcUrl, chainId: cfg.chainId, registry: cfg.registry, agentId: cfg.agentId, verifierKey: cfg.verifierKey as Hex | undefined });
const store = new Store(openDb(cfg.dbPath));

let bot: ReturnType<typeof makeBot> | undefined;
const service = new Legitname(store, chain, liveProofs, {
  sessionMinutes: cfg.sessionMinutes,
  notify: async (chatId, text) => { await bot?.api.sendMessage(chatId, text); },
  claimTime: async (handle) => {
    const r = await fetch(`https://agentid.prd.space.id/v1/handles/${handle}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { blockNumber?: number };
    return j.blockNumber ? chain.blockTime(BigInt(j.blockNumber)) : null;
  },
  log: (m) => console.log(new Date().toISOString(), m),
});

startApi(service, cfg.apiPort);
console.log(`API on :${cfg.apiPort} · registry ${cfg.registry} · chain ${cfg.chainId}`);
if (!cfg.verifierKey) console.warn("VERIFIER_PRIVATE_KEY not set: links can't be written (read-only mode)");

if (cfg.telegramToken) {
  bot = makeBot({ token: cfg.telegramToken, service, registry: cfg.registry, sessionMinutes: cfg.sessionMinutes });
  void bot.start({ onStart: (me) => console.log(`bot @${me.username} running`) });
} else console.warn("TELEGRAM_BOT_TOKEN not set: bot disabled");

let busy = false;
setInterval(async () => {
  if (busy) return;
  busy = true;
  try {
    await pollOnce({ chain, store, service, confirmations: cfg.confirmations, startBlock: cfg.startBlock });
  } catch (e) {
    console.error("poll error:", (e as Error).message);
  } finally {
    busy = false;
  }
}, cfg.pollMs);
setInterval(() => void service.tryPendingProofs().catch(() => {}), 60_000);

let claimsBusy = false;
setInterval(async () => {
  if (claimsBusy) return;
  claimsBusy = true;
  try {
    await pollClaimsOnce({ chain, store, service, confirmations: cfg.confirmations });
  } catch (e) {
    console.error("claims poll error:", (e as Error).message);
  } finally {
    claimsBusy = false;
  }
}, 10_000);
