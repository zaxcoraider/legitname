"use client";

import { useEffect, useState } from "react";
import { API_URL } from "../lib/config";
import { CountUp } from "./Motion";

/** Live count of Agent ID holders who have used legitname (from the backend's chain index). */
export function Stats() {
  const [s, setS] = useState<{ holders: number; links: number; projects: number } | null>(null);
  useEffect(() => {
    fetch(`${API_URL}/stats`).then((r) => (r.ok ? r.json() : null)).then(setS).catch(() => setS(null));
  }, []);
  if (!s || s.holders === 0) return null;
  return (
    <p className="stats">
      <strong><CountUp to={s.holders} /></strong> Agent ID {s.holders === 1 ? "holder has" : "holders have"} used legitname
      {s.links ? <>, with <strong><CountUp to={s.links} /></strong> verified {s.links === 1 ? "account" : "accounts"}</> : null}.
      {" "}Every one is a transaction on BNB Chain you can check.
    </p>
  );
}
