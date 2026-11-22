"use client";

import { MotionConfig, motion, useMotionValue, useSpring, useTransform, animate, useInView, type Variants } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Respect the visitor's "reduce motion" setting everywhere. */
export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

const rise: Variants = {
  hidden: { opacity: 0, y: 28, filter: "blur(8px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] } },
};

/** Fades/rises a block in once when it scrolls into view. Children with `Item` stagger. */
export function Reveal({ children, className, delay = 0, as = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "section" }) {
  const C = as === "section" ? motion.section : motion.div;
  return (
    <C
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-80px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.09, delayChildren: delay } } }}
    >
      {children}
    </C>
  );
}

export function Item({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "div" | "li" | "p" | "h2" }) {
  const C = motion[as];
  return <C className={className} variants={rise}>{children}</C>;
}

/** Terminal entrance on first load. */
export function Rise({ children, delay = 0.15 }: { children: ReactNode; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 36, scale: 0.98, filter: "blur(10px)" }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** A soft glow that follows the pointer inside its parent (desktop only, decorative). */
export function Spotlight() {
  const x = useMotionValue(-1000);
  const y = useMotionValue(-1000);
  const sx = useSpring(x, { stiffness: 120, damping: 20, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 120, damping: 20, mass: 0.6 });
  const bg = useTransform([sx, sy], ([a, b]) =>
    `radial-gradient(420px circle at ${a}px ${b}px, rgba(61,255,154,0.12), transparent 60%)`);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent || window.matchMedia("(pointer: coarse)").matches) return;
    const move = (e: PointerEvent) => {
      const r = parent.getBoundingClientRect();
      x.set(e.clientX - r.left);
      y.set(e.clientY - r.top);
    };
    parent.addEventListener("pointermove", move);
    return () => parent.removeEventListener("pointermove", move);
  }, [x, y]);
  return <motion.div ref={ref} aria-hidden="true" className="spotlight" style={{ background: bg }} />;
}

/** Counts up to `to` when it comes into view. */
export function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration: 1.4, ease: [0.16, 1, 0.3, 1], onUpdate: (n) => setV(Math.round(n)) });
    return () => c.stop();
  }, [inView, to]);
  return <span ref={ref}>{v.toLocaleString("en-US")}</span>;
}

/** Springy verdict badge. */
export function Pop({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.span
      className={className}
      initial={{ opacity: 0, scale: 1.6, filter: "blur(6px)" }}
      animate={{ opacity: [0, 1, 0.5, 1], scale: 1, filter: "blur(0px)" }}
      transition={{ duration: 0.6, ease: [0.2, 1.4, 0.4, 1], opacity: { times: [0, 0.5, 0.65, 1], duration: 0.6 } }}
    >
      {children}
    </motion.span>
  );
}
