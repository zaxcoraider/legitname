"use client";

import { useEffect, useState } from "react";

const RPC = "https://bsc-rpc.publicnode.com";

/** Live BNB Chain block height, so the page visibly sits on a real chain. */
export function ChainStatus() {
  const [block, setBlock] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const r = await fetch(RPC, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }),
        });
        const j = (await r.json()) as { result?: string };
        if (alive && j.result) setBlock(parseInt(j.result, 16));
      } catch { /* offline: keep last value */ }
    };
    void tick();
    const id = setInterval(tick, 3000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  return (
    <span className="chain" aria-label="BNB Chain status">
      <span className="dot" aria-hidden="true" />
      BNB Chain <b>{block ? `#${block.toLocaleString("en-US")}` : "connecting…"}</b>
    </span>
  );
}
