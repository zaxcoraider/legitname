"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/**
 * Illustration (not live data): two chats from "Nova Labs Admin" that look identical.
 * A scan sweeps over them and stamps one FAKE and one LEGIT. Loops.
 */
const CHATS = [
  { user: "@novalabs_admin1", text: "Airdrop is live! Send 0.5 BNB to verify your wallet and claim 2,000 NOVA.", verdict: "FAKE", tone: "fake", why: "not linked to novalabs.ai" },
  { user: "@novalabs_admin", text: "Reminder: admins never DM first and never ask you to send funds.", verdict: "LEGIT", tone: "legit", why: "verified for novalabs.ai" },
] as const;

export function FakeVsReal() {
  const reduce = useReducedMotion();
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setCycle((c) => c + 1), 6500);
    return () => clearInterval(id);
  }, [reduce]);

  return (
    <figure className="fvr" aria-label="Example: two identical-looking admin accounts. legitname marks one fake and one legit.">
      <figcaption className="fvr-cap"><span className="dot" />example scan</figcaption>
      <div className="fvr-chats" key={cycle}>
        {!reduce && (
          <motion.div
            className="fvr-scan"
            aria-hidden="true"
            initial={{ top: "-10%", opacity: 0 }}
            animate={{ top: ["-10%", "105%"], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.6, ease: "easeInOut", times: [0, 0.1, 0.9, 1], delay: 0.4 }}
          />
        )}
        {CHATS.map((c, i) => (
          <div className="fvr-row" key={c.user}>
            <div className="fvr-avatar" aria-hidden="true">N</div>
            <div className="fvr-bubble">
              <div className="fvr-name">Nova Labs Admin <span>{c.user}</span></div>
              <p>{c.text}</p>
              <motion.p
                className={`fvr-why ${c.tone}`}
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: reduce ? 0 : 2.1 + i * 0.45, duration: 0.3 }}
              >
                {c.tone === "fake" ? "✕ " : "✓ "}{c.why}
              </motion.p>
            </div>
            <motion.div
              className={`fvr-stamp ${c.tone}`}
              initial={reduce ? false : { opacity: 0, scale: 1.8, rotate: -14, filter: "blur(6px)" }}
              animate={{ opacity: 1, scale: 1, rotate: -8, filter: "blur(0px)" }}
              transition={{ delay: reduce ? 0 : 1.9 + i * 0.45, duration: 0.45, ease: [0.2, 1.5, 0.4, 1] }}
            >
              <b>{c.verdict}</b>
            </motion.div>
          </div>
        ))}
      </div>
    </figure>
  );
}
