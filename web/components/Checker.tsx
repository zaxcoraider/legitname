"use client";

import { useEffect, useState } from "react";
import { API_URL } from "../lib/config";
import type { CheckResult } from "../lib/types";
import { ResultDoc } from "./ResultDoc";

export function Checker({ initial, autoRun }: { initial?: string; autoRun?: boolean }) {
  const [q, setQ] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<CheckResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function run(query: string) {
    const v = query.trim();
    if (!v) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`${API_URL}/check?q=${encodeURIComponent(v)}`);
      if (r.status === 429) throw new Error("Too many checks in a minute. Wait a moment and try again.");
      if (!r.ok) throw new Error("The checker didn't answer. Try again in a moment.");
      setRes((await r.json()) as CheckResult);
    } catch (e) {
      setRes(null);
      setErr(e instanceof TypeError ? "Can't reach the checker right now. Check your connection and try again." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (autoRun && initial) void run(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const example = (v: string) => { setQ(v); void run(v); };

  return (
    <div>
      <form className="check" onSubmit={(e) => { e.preventDefault(); void run(q); }} role="search">
        <label htmlFor="q" className="sr-only" style={{ position: "absolute", left: -9999 }}>Username, link or name.ai</label>
        <input
          id="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="@username, link, or bob.ai"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
          enterKeyHint="search"
        />
        <button className="btn" type="submit" disabled={busy}>{busy ? "Checking…" : "Check"}</button>
      </form>
      <p className="examples">
        Try <button type="button" onClick={() => example("legitname.ai")}>legitname.ai</button> or{" "}
        <button type="button" onClick={() => example("@admin_support_help")}>@admin_support_help</button>
      </p>
      {err && <p className="error" role="alert">{err}</p>}
      {res && <ResultDoc r={res} />}
    </div>
  );
}
