"use client";

import { useEffect, useRef, useState } from "react";
import { API_URL } from "../lib/config";
import type { CheckResult } from "../lib/types";
import { ResultDoc } from "./ResultDoc";
import { emit } from "../lib/events";
import { moodOf } from "../lib/mood";
import { playVerdict } from "../lib/sound";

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
  const [ph, setPh] = useState("");
  const [touched, setTouched] = useState(!!initial);
  const [egg, setEgg] = useState(false);
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);

  // animated placeholder until the user touches the input
  useEffect(() => {
    if (touched || reduced) { setPh("@handle, link or name.ai"); return; }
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
    <div className={`scanner${busy ? " is-scanning" : ""}`}>
      <form className="scan-bar" onSubmit={(e) => { e.preventDefault(); void run(q); }} role="search">
        <span className="radar" aria-hidden="true"><i /></span>
        <input
          ref={inputRef}
          id="q"
          name="legitname-check"
          type="search"
          autoComplete="off"
          data-1p-ignore="true"
          data-lpignore="true"
          data-form-type="other"
          value={q}
          onChange={(e) => { setTouched(true); setQ(e.target.value); }}
          onFocus={() => { setTouched(true); emit({ type: "typing", active: true }); }}
          onBlur={() => emit({ type: "typing", active: false })}
          placeholder={ph}
          aria-label="Handle, link or name.ai to check"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
          enterKeyHint="search"
        />
        <button className="scan-btn" type="submit" disabled={busy}>{busy ? "Scanning" : "Scan"}</button>
        <span className="beam" aria-hidden="true" />
      </form>
      <div className="chips">
        <span>Try</span>
        <button type="button" onClick={() => example("legitname.ai")}>legitname.ai</button>
        <button type="button" onClick={() => example("@admin_support_help")}>@admin_support_help</button>
      </div>
      {busy && <p className="scan-status" role="status">scanning BNB Chain…</p>}
      {egg && <div className="hud"><p className="line sys">scout: beep boop. thanks for checking before you trust. 🛰️</p></div>}
      {err && <p className="error" role="alert">{err}</p>}
      {res && <div className="hud"><ResultDoc r={res} /></div>}
    </div>
  );
}
