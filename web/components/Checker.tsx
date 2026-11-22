"use client";

import { useEffect, useRef, useState } from "react";
import { API_URL } from "../lib/config";
import type { CheckResult } from "../lib/types";
import { ResultDoc } from "./ResultDoc";
import { emit } from "../lib/events";
import { moodOf } from "../lib/mood";
import { playVerdict } from "../lib/sound";

const BOOT: [string, string][] = [
  ["connecting to BNB Chain", "ok"],
  ["agent id registry 0x60B9…022F", "ok"],
  ["legitname registry", "ok"],
  ["ready. paste a @username, link or name.ai", ""],
];
const DEMO = ["@admin_support_help", "legitname.ai", "x.com/legitname_app", "t.me/legitnamebot", "your-project.com"];

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => setR(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  return r;
}

export function Checker({ initial, autoRun }: { initial?: string; autoRun?: boolean }) {
  const [q, setQ] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<CheckResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [boot, setBoot] = useState(0);
  const [ph, setPh] = useState("");
  const [touched, setTouched] = useState(!!initial);
  const [egg, setEgg] = useState(false);
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);

  // one-time boot sequence
  useEffect(() => {
    if (reduced) { setBoot(BOOT.length); return; }
    let n = 0;
    const id = setInterval(() => { n++; setBoot(n); if (n >= BOOT.length) clearInterval(id); }, 260);
    return () => clearInterval(id);
  }, [reduced]);

  // animated placeholder until the user touches the input
  useEffect(() => {
    if (touched || reduced) { setPh("@username, link, or bob.ai"); return; }
    let i = 0, shown = 0, hold = 0, erase = false;
    const id = setInterval(() => {
      const w = DEMO[i % DEMO.length]!;
      if (!erase) { shown++; if (shown >= w.length) { erase = true; hold = 26; } }
      else if (hold > 0) hold--;
      else { shown--; if (shown <= 0) { erase = false; i++; } }
      setPh(w.slice(0, Math.max(shown, 0)));
    }, 60);
    return () => clearInterval(id);
  }, [touched, reduced]);

  async function run(query: string) {
    const v = query.trim();
    if (!v) { inputRef.current?.focus(); return; }
    setErr(null);
    setRes(null);
    if (v.toLowerCase() === "scout") { setEgg(true); emit({ type: "spin" }); return; }
    setEgg(false);
    setBusy(true);
    try {
      const r = await fetch(`${API_URL}/check?q=${encodeURIComponent(v)}`);
      if (r.status === 429) throw new Error("rate limit: too many checks in a minute. wait a moment.");
      if (!r.ok) throw new Error("the checker didn't answer. try again in a moment.");
      const result = (await r.json()) as CheckResult;
      setRes(result);
      const mood = moodOf(result);
      emit({ type: "verdict", mood });
      playVerdict(mood);
    } catch (e) {
      setErr(e instanceof TypeError ? "can't reach the checker right now. check your connection and try again." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (autoRun && initial) void run(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const example = (v: string) => { setTouched(true); setQ(v); void run(v); };

  return (
    <div className="term">
      <div className="term-bar" aria-hidden="true">
        <i /><i /><i /><span>legitname: check</span><span className="right">bsc · mainnet</span>
      </div>
      <div className="term-body">
        {initial === undefined && (
          <div className="out" style={{ marginTop: 0, borderTop: 0, paddingTop: 0, marginBottom: 14 }} aria-hidden="true">
            {BOOT.slice(0, boot).map(([l, ok]) => (
              <p key={l} className="line sys boot"><span>&gt; {l}</span>{ok && <><i aria-hidden="true" /><b>{ok}</b></>}</p>
            ))}
          </div>
        )}
        <form className="prompt" onSubmit={(e) => { e.preventDefault(); void run(q); }} role="search">
          <label htmlFor="q">$ check</label>
          <input
            ref={inputRef}
            id="q"
            value={q}
            onChange={(e) => { setTouched(true); setQ(e.target.value); }}
            onFocus={() => { setTouched(true); emit({ type: "typing", active: true }); }}
            onBlur={() => emit({ type: "typing", active: false })}
            placeholder={ph}
            aria-label="Username, link or name.ai to check"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="url"
            enterKeyHint="search"
          />
          <button className="run" type="submit" disabled={busy}>{busy ? "…" : "run"}</button>
        </form>
        <p className="hints">
          try <button type="button" onClick={() => example("legitname.ai")}>legitname.ai</button> ·{" "}
          <button type="button" onClick={() => example("@admin_support_help")}>@admin_support_help</button>
        </p>
        {busy && <div className="out"><p className="line sys">&gt; reading BNB Chain…</p></div>}
        {egg && <div className="out"><p className="line sys">&gt; scout: beep boop. thanks for checking before you trust. 🛰️</p></div>}
        {err && <p className="error" role="alert">&gt; error: {err}</p>}
        {res && <ResultDoc r={res} />}
      </div>
    </div>
  );
}
