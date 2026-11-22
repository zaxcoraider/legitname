"use client";

import { motion, useAnimation, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Scout, type Mood } from "./Scout";
import { on } from "../lib/events";

/** Hero Scout: eyes follow the pointer, look at the input while you type, react to verdicts. */
export function LiveScout({ size = 260 }: { size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [mood, setMood] = useState<Mood>("normal");
  const typing = useRef(false);
  const reduce = useReducedMotion();
  const body = useAnimation();

  useEffect(() => {
    if (reduce) return;
    const move = (e: PointerEvent) => {
      if (typing.current || !ref.current) return;
      const r = ref.current.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height * 0.45);
      const d = Math.max(1, Math.hypot(dx, dy));
      const k = Math.min(1, d / 420);
      setLook({ x: (dx / d) * 7 * k, y: (dy / d) * 5 * k });
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [reduce]);

  useEffect(() => {
    let reset: ReturnType<typeof setTimeout> | undefined;
    const off = on((e) => {
      if (e.type === "typing") {
        typing.current = e.active;
        if (e.active) setLook({ x: -6, y: 5 }); // glance down-left at the terminal
      } else if (e.type === "verdict") {
        setMood(e.mood);
        if (!reduce) void body.start({ y: [0, -14, 0, -5, 0], transition: { duration: 0.6 } });
        clearTimeout(reset);
        reset = setTimeout(() => setMood("normal"), 6000);
      } else if (e.type === "spin" && !reduce) {
        void body.start({ rotate: [0, 360], scale: [1, 1.12, 1], transition: { duration: 1 } });
        setMood("happy");
        clearTimeout(reset);
        reset = setTimeout(() => setMood("normal"), 2500);
      }
    });
    return () => { off(); clearTimeout(reset); };
  }, [body, reduce]);

  return (
    <motion.div ref={ref} animate={body} style={{ display: "inline-block" }}>
      <Scout size={size} mood={mood} look={look} title="Scout, legitname's inspector bot" />
    </motion.div>
  );
}
