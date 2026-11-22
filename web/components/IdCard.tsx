"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { API_URL } from "../lib/config";
import { platformName, linkHref, type CheckResult } from "../lib/types";
import { moodOf } from "../lib/mood";
import { Scout } from "./Scout";

const date = (t: number) => new Date(t * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Holographic "Agent ID proof" card for a profile page. Foil shimmer follows pointer. */
export function IdCard({ handle }: { handle: string }) {
  const [r, setR] = useState<CheckResult | null>(null);
  const [err, setErr] = useState(false);
  const [qr, setQr] = useState("");
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`${API_URL}/check?q=${encodeURIComponent(handle + ".ai")}`)
      .then((x) => (x.ok ? x.json() : Promise.reject()))
      .then(setR)
      .catch(() => setErr(true));
    QRCode.toString(`${window.location.origin}/${handle}.ai`, { type: "svg", margin: 0, color: { dark: "#0a0a08", light: "#0000" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [handle]);

  const onMove = (e: React.PointerEvent) => {
    const el = card.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width;
    const y = (e.clientY - b.top) / b.height;
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    el.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 14}deg`);
  };
  const onLeave = () => {
    const el = card.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  if (err) return <p className="error">&gt; can&apos;t load this profile right now. try again in a moment.</p>;

  const mood = r ? moodOf(r) : "normal";
  const status = !r ? "CHECKING" : r.panic ? "COMPROMISED" : r.lookalikeOf ? "LOOKALIKE" : r.status === "verified" ? "VERIFIED"
    : r.status === "no_such_name" ? "NOT CLAIMED" : "NO LINKS YET";
  const tone = !r ? "" : r.panic || r.status === "no_such_name" ? "fake" : r.lookalikeOf || r.status === "not_linked" ? "warn" : "legit";

  return (
    <div className="idcard-stage">
      <div ref={card} className={`idcard ${tone}`} onPointerMove={onMove} onPointerLeave={onLeave}>
        <div className="foil" aria-hidden="true" />
        <div className="idcard-top">
          <span>legit<b>name</b></span>
          <span className="idcard-kind">AGENT ID PROOF · BNB CHAIN</span>
        </div>
        <div className="idcard-main">
          <div className="idcard-face"><Scout size={96} mood={mood} /></div>
          <div className="idcard-id">
            <div className="idcard-name">{handle}.ai</div>
            <div className={`idcard-status ${tone}`}><span className="dot" />{status}</div>
            {r?.idAgeDays != null && <div className="idcard-meta">Agent ID age: {r.idAgeDays === 0 ? "claimed today" : `${r.idAgeDays} days`}</div>}
          </div>
        </div>
        {r?.panic && <div className="idcard-alert">Owner reports a possible hack since {date(r.panic.since)}. Don&apos;t send money.</div>}
        {r?.lookalikeOf && <div className="idcard-alert warn">This is NOT {r.lookalikeOf}.ai. The name only looks similar.</div>}
        <div className="idcard-bottom">
          <ul className="idcard-links">
            {(r?.links ?? []).map((l) => {
              const href = linkHref(l);
              return (
                <li key={l.platform + l.label}>
                  <span>{platformName[l.platform]}</span>
                  {href ? <a href={href} rel="nofollow noopener" target="_blank">{l.label}</a> : l.label}
                </li>
              );
            })}
            {r && !r.links?.length && <li className="none">No verified accounts yet</li>}
          </ul>
          {qr && <div className="idcard-qr" aria-label={`QR code for ${handle}.ai`} dangerouslySetInnerHTML={{ __html: qr }} />}
        </div>
        <div className="idcard-fine">A check mark proves account ownership, not honesty.</div>
      </div>
    </div>
  );
}
