"use client";

import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

const GLYPHS = "!<>-_\\/[]{}=+*^?#@$%&01ABCDEFxyz";

/** Text that "decrypts" from random glyphs into the real words when it scrolls into view. */
export function Scramble({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const reduce = useReducedMotion();
  const [out, setOut] = useState(text);
  useEffect(() => {
    if (!inView || reduce) return;
    let frame = 0;
    const total = 22;
    const id = setInterval(() => {
      frame++;
      const done = Math.floor((frame / total) * text.length);
      setOut(text.split("").map((ch, i) => (i < done || ch === " " ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(""));
      if (frame >= total) { clearInterval(id); setOut(text); }
    }, 38);
    return () => clearInterval(id);
  }, [inView, reduce, text]);
  return <span ref={ref} className={className} aria-label={text}><span aria-hidden="true">{out}</span></span>;
}
