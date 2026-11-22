// Polls registry events with eth_getLogs (stateless; works on public RPCs) and feeds the service.
import type { Chain } from "./chain.js";
import type { Store } from "./db.js";
import type { Legitname } from "./service.js";

export async function pollOnce(p: {
  chain: Chain;
  store: Store;
  service: Legitname;
  confirmations: bigint;
  startBlock?: bigint;
  maxRange?: bigint;
}): Promise<{ from: bigint; to: bigint } | null> {
  const latest = (await p.chain.latestBlock()) - p.confirmations;
  const cursor = p.store.getCursor() ?? (p.startBlock !== undefined ? p.startBlock - 1n : latest - 1n);
  if (latest <= cursor) return null;
  const from = cursor + 1n;
  const to = latest - from + 1n > (p.maxRange ?? 2000n) ? from + (p.maxRange ?? 2000n) - 1n : latest;
  const events = await p.chain.registryEvents(from, to);
  events.sort((a, b) => (a.block === b.block ? a.logIndex - b.logIndex : a.block < b.block ? -1 : 1));
  await p.service.handleEvents(events);
  p.store.setCursor(to);
  return { from, to };
}

/** Polls new Agent ID claims for the lookalike alarm (separate cursor). */
export async function pollClaimsOnce(p: {
  chain: Chain;
  store: Store;
  service: Legitname;
  confirmations: bigint;
  maxRange?: bigint;
}): Promise<{ from: bigint; to: bigint } | null> {
  const KEY = "agentid_cursor";
  const latest = (await p.chain.latestBlock()) - p.confirmations;
  const cursor = p.store.getCursor(KEY) ?? latest - 1n;
  if (latest <= cursor) return null;
  const from = cursor + 1n;
  const max = p.maxRange ?? 500n;
  const to = latest - from + 1n > max ? from + max - 1n : latest;
  await p.service.handleClaims(await p.chain.agentIdClaims(from, to));
  p.store.setCursor(to, KEY);
  return { from, to };
}
