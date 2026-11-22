// Independent user count from the blockchain only (no legitname database).
// Counts unique wallets that sent a successful transaction to the LegitnameRegistry
// and hold an Agent ID, within the hackathon Submission Period.
//
// Usage:
//   REGISTRY=0x... npx tsx scripts/count-users.ts [--names]
// Optional env:
//   ETHERSCAN_API_KEY  full history via the Etherscan V2 API (chainid 56). Needs a paid plan for BNB
//                      Chain; on the free plan the script falls back to RPC event logs automatically.
//   BSC_RPC_URL        default https://bsc-rpc.publicnode.com
//   FROM_BLOCK         first block to scan when using RPC logs (default: latest - 200000)
import { createPublicClient, http, parseAbi, type Address, type Hex } from "viem";
import { bsc } from "viem/chains";

const REGISTRY = (process.env.REGISTRY ?? "") as Address;
if (!/^0x[0-9a-fA-F]{40}$/.test(REGISTRY)) {
  console.error("Set REGISTRY=0x... (the LegitnameRegistry address)");
  process.exit(1);
}
const AGENT_ID = "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F" as Address;
const START = Date.parse("2026-11-18T08:00:00Z") / 1000;
const END = Date.parse("2026-12-09T08:00:00Z") / 1000;
const SHOW_NAMES = process.argv.includes("--names");

const pub = createPublicClient({ chain: bsc, transport: http(process.env.BSC_RPC_URL ?? "https://bsc-rpc.publicnode.com") });
const agentIdAbi = parseAbi(["function balanceOf(address) view returns (uint256)", "function handleOf(address) view returns (string)"]);
const registryEvents = parseAbi([
  "event Ping(address indexed holder, string handle, uint256 amount)",
  "event PanicSet(address indexed holder, string handle)",
  "event PanicClearRequested(address indexed holder, string handle, uint64 clearAt)",
]);

interface SentTx { from: Address; hash: Hex; block: bigint; time: number }

/** Full history: every successful tx whose `to` is the registry (Etherscan V2). */
async function fromExplorer(key: string): Promise<SentTx[]> {
  const out: SentTx[] = [];
  for (let page = 1; ; page++) {
    const u = new URL("https://api.etherscan.io/v2/api");
    Object.entries({ chainid: "56", module: "account", action: "txlist", address: REGISTRY, startblock: "0",
      endblock: "latest", page: String(page), offset: "1000", sort: "asc", apikey: key })
      .forEach(([k, v]) => u.searchParams.set(k, v));
    const j = (await (await fetch(u)).json()) as { status: string; message: string; result: unknown };
    if (!Array.isArray(j.result)) {
      if (j.message === "No transactions found") break;
      throw new Error(`explorer: ${j.message} ${String(j.result)}`);
    }
    const rows = j.result as { from: string; to: string; hash: string; blockNumber: string; timeStamp: string; isError: string; txreceipt_status: string }[];
    for (const t of rows) {
      if (t.to.toLowerCase() !== REGISTRY.toLowerCase()) continue;
      if (t.isError !== "0" || t.txreceipt_status === "0") continue;
      out.push({ from: t.from as Address, hash: t.hash as Hex, block: BigInt(t.blockNumber), time: Number(t.timeStamp) });
    }
    if (rows.length < 1000) break;
  }
  return out;
}

/** Recent history from events (public RPCs prune old logs; use the explorer for full history). */
async function fromLogs(): Promise<SentTx[]> {
  const latest = await pub.getBlockNumber();
  let from = process.env.FROM_BLOCK ? BigInt(process.env.FROM_BLOCK) : latest - 200_000n;
  const out: SentTx[] = [];
  const times = new Map<bigint, number>();
  while (from <= latest) {
    const to = from + 4_999n > latest ? latest : from + 4_999n;
    const logs = await pub.getLogs({ address: REGISTRY, events: registryEvents, fromBlock: from, toBlock: to });
    for (const l of logs) {
      const b = l.blockNumber as bigint;
      if (!times.has(b)) times.set(b, Number((await pub.getBlock({ blockNumber: b })).timestamp));
      // These events are only emitted for txs the holder sent; confirm with the tx sender anyway.
      const tx = await pub.getTransaction({ hash: l.transactionHash as Hex });
      if (tx.to?.toLowerCase() !== REGISTRY.toLowerCase()) continue;
      out.push({ from: tx.from, hash: tx.hash, block: b, time: times.get(b)! });
    }
    from = to + 1n;
  }
  return out;
}

const key = process.env.ETHERSCAN_API_KEY;
console.log(`Registry ${REGISTRY}\nSource: ${key ? "Etherscan V2 API (full history)" : "RPC event logs (recent blocks only; set ETHERSCAN_API_KEY for full history)"}`);
let txs: SentTx[];
try {
  txs = key ? await fromExplorer(key) : await fromLogs();
} catch (e) {
  // Etherscan's free plan doesn't cover BNB Chain transaction history: fall back to event logs.
  console.log(`Explorer unavailable (${(e as Error).message.slice(0, 80)}). Falling back to RPC event logs.`);
  txs = await fromLogs();
}

const firstBySender = new Map<string, SentTx>();
for (const t of txs.sort((a, b) => (a.block < b.block ? -1 : 1))) {
  const k = t.from.toLowerCase();
  if (!firstBySender.has(k)) firstBySender.set(k, t);
}

let holders = 0;
let inPeriod = 0;
const perDay = new Map<string, number>();
const names: string[] = [];
for (const [addr, first] of firstBySender) {
  const bal = await pub.readContract({ address: AGENT_ID, abi: agentIdAbi, functionName: "balanceOf", args: [addr as Address] });
  if (bal === 0n) continue;
  holders++;
  const inWindow = first.time >= START && first.time < END;
  if (inWindow) {
    inPeriod++;
    const day = new Date(first.time * 1000).toISOString().slice(0, 10);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  if (SHOW_NAMES) names.push(`${await pub.readContract({ address: AGENT_ID, abi: agentIdAbi, functionName: "handleOf", args: [addr as Address] })}.ai${inWindow ? "" : " (outside period)"}`);
}

console.log(`\nSuccessful txs to the contract: ${txs.length}`);
console.log(`Unique senders: ${firstBySender.size}`);
console.log(`Unique senders holding an Agent ID: ${holders}`);
console.log(`...whose first tx is inside the Submission Period: ${inPeriod}  (Innovation Award gate: 30)`);
if (perDay.size) {
  console.log(`\nNew users per day (UTC):`);
  for (const [d, n] of [...perDay].sort()) console.log(`  ${d}  +${n}`);
}
if (SHOW_NAMES) console.log(`\nNames:\n  ${names.sort().join("\n  ")}`);
