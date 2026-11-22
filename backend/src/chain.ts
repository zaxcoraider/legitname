// Everything that touches BSC goes through the `Chain` interface (tests use a fake).
import {
  createPublicClient,
  createWalletClient,
  decodeAbiParameters,
  http,
  parseAbi,
  parseEventLogs,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bsc, foundry } from "viem/chains";

export const registryAbi = parseAbi([
  "event Ping(address indexed holder, string handle, uint256 amount)",
  "event PanicSet(address indexed holder, string handle)",
  "event PanicClearRequested(address indexed holder, string handle, uint64 clearAt)",
  "event LinkSet(address indexed holder, bytes32 indexed linkKey, bytes32 proofRef)",
  "event LinkRemoved(address indexed holder, bytes32 indexed linkKey, bool byHolder)",
  "function setLink(address holder, bytes32 linkKey, bytes32 proofRef)",
  "function removeLink(bytes32 linkKey)",
  "function holderOfLink(bytes32) view returns (address)",
  "function isPanicked(address) view returns (bool)",
  "function verifier() view returns (address)",
]);

export const agentIdAbi = parseAbi([
  "function handleOf(address) view returns (string)",
  "function ownerOfHandle(string) view returns (address)",
]);

export type RegistryEvent =
  | { kind: "Ping"; holder: Address; handle: string; amount: bigint; tx: Hex; logIndex: number; block: bigint }
  | { kind: "PanicSet"; holder: Address; handle: string; tx: Hex; logIndex: number; block: bigint }
  | { kind: "PanicClearRequested"; holder: Address; handle: string; clearAt: bigint; tx: Hex; logIndex: number; block: bigint }
  | { kind: "LinkSet"; holder: Address; linkKey: Hex; tx: Hex; logIndex: number; block: bigint }
  | { kind: "LinkRemoved"; holder: Address; linkKey: Hex; byHolder: boolean; tx: Hex; logIndex: number; block: bigint };

/** Agent ID registry: Registered(bytes32 indexed labelhash, address indexed owner, string handle). */
export const AGENT_ID_REGISTERED_TOPIC =
  "0x663d34a86c6277aafbd5c6912c96cc5df091e6702ea3ea91b8f378adcbd8a5e5" as const;

export interface Chain {
  ownerOfHandle(handle: string): Promise<Address>;
  latestBlock(): Promise<bigint>;
  blockTime(block: bigint): Promise<number>;
  registryEvents(fromBlock: bigint, toBlock: bigint): Promise<RegistryEvent[]>;
  /** Sends setLink and waits until it is mined. Returns the tx hash. */
  setLink(holder: Address, linkKey: Hex, proofRef: Hex): Promise<Hex>;
  removeLink(linkKey: Hex): Promise<Hex>;
  /** New Agent ID claims (handles) in a block range. */
  agentIdClaims(fromBlock: bigint, toBlock: bigint): Promise<{ handle: string; block: bigint }[]>;
}

const ZERO = "0x0000000000000000000000000000000000000000";

export function makeChain(opts: {
  rpcUrl: string;
  chainId: number;
  registry: Address;
  agentId: Address;
  verifierKey?: Hex;
}): Chain {
  const chain = opts.chainId === 56 ? bsc : { ...foundry, id: opts.chainId };
  const pub = createPublicClient({ chain, transport: http(opts.rpcUrl) });
  const account = opts.verifierKey ? privateKeyToAccount(opts.verifierKey) : undefined;
  const wallet = account ? createWalletClient({ chain, account, transport: http(opts.rpcUrl) }) : undefined;

  const write = async (fn: "setLink" | "removeLink", args: readonly unknown[]): Promise<Hex> => {
    if (!wallet || !account) throw new Error("VERIFIER_PRIVATE_KEY not set: cannot write links");
    const { request } = await pub.simulateContract({
      address: opts.registry,
      abi: registryAbi,
      functionName: fn,
      args: args as never,
      account,
    });
    const hash = await wallet.writeContract(request);
    const rcpt = await pub.waitForTransactionReceipt({ hash, timeout: 120_000 });
    if (rcpt.status !== "success") throw new Error(`${fn} reverted: ${hash}`);
    return hash;
  };

  return {
    async ownerOfHandle(handle) {
      return pub.readContract({ address: opts.agentId, abi: agentIdAbi, functionName: "ownerOfHandle", args: [handle] });
    },
    latestBlock: () => pub.getBlockNumber(),
    async blockTime(block) {
      return Number((await pub.getBlock({ blockNumber: block })).timestamp);
    },
    async registryEvents(fromBlock, toBlock) {
      const logs = await pub.getLogs({ address: opts.registry, fromBlock, toBlock });
      const parsed = parseEventLogs({ abi: registryAbi, logs, strict: false });
      const out: RegistryEvent[] = [];
      for (const l of parsed) {
        const base = { tx: l.transactionHash as Hex, logIndex: Number(l.logIndex), block: l.blockNumber as bigint };
        const a = l.args as Record<string, unknown>;
        switch (l.eventName) {
          case "Ping":
            out.push({ kind: "Ping", holder: a.holder as Address, handle: String(a.handle), amount: a.amount as bigint, ...base });
            break;
          case "PanicSet":
            out.push({ kind: "PanicSet", holder: a.holder as Address, handle: String(a.handle), ...base });
            break;
          case "PanicClearRequested":
            out.push({ kind: "PanicClearRequested", holder: a.holder as Address, handle: String(a.handle), clearAt: a.clearAt as bigint, ...base });
            break;
          case "LinkSet":
            out.push({ kind: "LinkSet", holder: a.holder as Address, linkKey: a.linkKey as Hex, ...base });
            break;
          case "LinkRemoved":
            out.push({ kind: "LinkRemoved", holder: a.holder as Address, linkKey: a.linkKey as Hex, byHolder: Boolean(a.byHolder), ...base });
            break;
        }
      }
      return out;
    },
    setLink: (holder, linkKey, proofRef) => write("setLink", [holder, linkKey, proofRef]),
    removeLink: (linkKey) => write("removeLink", [linkKey]),
    async agentIdClaims(fromBlock, toBlock) {
      const logs = await pub.getLogs({ address: opts.agentId, fromBlock, toBlock });
      const out: { handle: string; block: bigint }[] = [];
      for (const l of logs) {
        if (l.topics[0] !== AGENT_ID_REGISTERED_TOPIC) continue;
        try {
          const [handle] = decodeAbiParameters([{ type: "string" }], l.data);
          out.push({ handle, block: l.blockNumber as bigint });
        } catch { /* not a string payload */ }
      }
      return out;
    },
  };
}

export const isZero = (a: string) => a.toLowerCase() === ZERO;
