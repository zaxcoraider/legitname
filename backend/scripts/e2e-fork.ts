// End-to-end test on a LOCAL fork of BSC (anvil). Nothing touches the real chain.
// Usage: anvil --fork-url https://bsc-rpc.publicnode.com --port 8546
//        forge create ... (see README) then:
//        REGISTRY=0x... npx tsx scripts/e2e-fork.ts
import { createPublicClient, createTestClient, http, walletActions, type Address, type Hex } from "viem";
import { bsc } from "viem/chains";
import { makeChain, registryAbi } from "../src/chain.js";
import { openDb, Store } from "../src/db.js";
import { Legitname } from "../src/service.js";
import { pollOnce } from "../src/poller.js";
import { linkKey } from "../src/links.js";
import { fmtCheck } from "../src/bot.js";
import { PANIC_CODE } from "../src/codes.js";

const RPC = process.env.FORK_RPC ?? "http://127.0.0.1:8546";
const REGISTRY = process.env.REGISTRY as Address;
const HOLDER = "0xF8bC453AD7067f288814062d6d2bb17f4fF5936d" as Address; // legitname.ai (real)
const AGENT_ID = "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F" as Address;
// anvil's public test key #1 (local only)
const VERIFIER_KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" as Hex;

const pub = createPublicClient({ chain: bsc, transport: http(RPC) });
const test = createTestClient({ chain: bsc, mode: "anvil", transport: http(RPC) }).extend(walletActions);

const chain = makeChain({ rpcUrl: RPC, chainId: 56, registry: REGISTRY, agentId: AGENT_ID, verifierKey: VERIFIER_KEY });
const store = new Store(openDb(":memory:"));
const msgs: string[] = [];
const svc = new Legitname(store, chain, { check: async () => false }, {
  sessionMinutes: 30,
  notify: async (_c, t) => { msgs.push(t); },
  log: (m) => console.log("  log:", m),
});

const assert = (c: unknown, m: string) => { if (!c) { console.error("❌ FAIL:", m); process.exit(1); } console.log("✅", m); };

async function sendAs(value: bigint): Promise<Hex> {
  const hash = await test.sendTransaction({ account: HOLDER, to: REGISTRY, value, chain: bsc });
  const r = await pub.waitForTransactionReceipt({ hash });
  console.log(`  send ${value} wei → status ${r.status}, gasUsed ${r.gasUsed}`);
  return hash;
}

const poll = () => pollOnce({ chain, store, service: svc, confirmations: 0n });

await test.impersonateAccount({ address: HOLDER });
await test.setBalance({ address: HOLDER, value: 10n ** 18n });
store.setCursor(await pub.getBlockNumber());

// 1) Telegram verification
const TG_ID = "424242";
const s = await svc.startSession({ handle: "legitname", platform: "telegram", accountRaw: TG_ID, accountLabel: "@founder", chatId: TG_ID });
assert(s.ok, `session created, code ${s.amount} BNB`);
const before = await pub.getBalance({ address: HOLDER });
const pingTx = await sendAs(s.session!.codeWei);
await poll();
const onchain = await pub.readContract({ address: REGISTRY, abi: registryAbi, functionName: "holderOfLink", args: [linkKey("telegram", TG_ID)] });
assert(onchain.toLowerCase() === HOLDER.toLowerCase(), "link written ON-CHAIN to legitname.ai's wallet");
const c = await svc.check(`tg:${TG_ID}`);
assert(c.status === "verified" && c.handle === "legitname", "check → verified legitname.ai");
console.log("\n" + fmtCheck(c) + "\n");
const after = await pub.getBalance({ address: HOLDER });
const gasOnly = (await pub.getTransactionReceipt({ hash: pingTx }));
const fee = gasOnly.gasUsed * gasOnly.effectiveGasPrice;
assert(before - after === fee, `holder paid only the gas fee (${fee} wei); the ${s.amount} BNB code came back`);

// 2) Panic
await sendAs(PANIC_CODE);
await poll();
const panicked = await pub.readContract({ address: REGISTRY, abi: registryAbi, functionName: "isPanicked", args: [HOLDER] });
assert(panicked, "panic flag ON on-chain");
const c2 = await svc.check("legitname.ai");
assert(c2.panic != null, "check shows 🚨");
assert(msgs.some((m) => m.includes("panic flag is now ON")), "owner notified on Telegram");
console.log("\n" + fmtCheck(c2) + "\n");
console.log("ALL E2E CHECKS PASSED");
