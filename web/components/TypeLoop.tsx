"use client";

import { useEffect, useState } from "react";

/** Types `prefix + word`, deletes the word, types the next one. Static for reduced motion. */
export function TypeLoop({ prefix, words, suffix = "" }: { prefix: string; words: string[]; suffix?: string }) {
  const [text, setText] = useState(prefix + words[0] + suffix);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    let shown = 0;
    let phase: "type" | "hold" | "erase" = "type";
    let wait = 0;
    let typedPrefix = 0;
    setText("");
    const id = setInterval(() => {
      if (typedPrefix < prefix.length) {
        typedPrefix++;
        setText(prefix.slice(0, typedPrefix));
        return;
      }
      const word = words[i % words.length]! + suffix;
      if (phase === "type") {
        shown++;
        if (shown >= word.length) { phase = "hold"; wait = 28; }
      } else if (phase === "hold") {
        if (--wait <= 0) phase = "erase";
      } else {
        shown--;
        if (shown <= 0) { phase = "type"; i++; }
      }
      setText(prefix + word.slice(0, shown));
    }, 55);
    return () => clearInterval(id);
  }, [prefix, words, suffix]);
  return <>{text}</>;
}
