import type { ReactNode } from "react";
import { motion, type Transition, type Variants } from "motion/react";

/* Shared motion language: one easing curve, one spring, consistent reveals.
   MotionConfig reducedMotion="user" (main.tsx) turns these into fades for
   people who prefer less motion. */

export const EASE = [0.16, 1, 0.3, 1] as const; // expo-out: fast start, long settle
export const SPRING: Transition = { type: "spring", stiffness: 380, damping: 34, mass: 0.8 };
export const SOFT_SPRING: Transition = { type: "spring", stiffness: 220, damping: 28 };

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14, filter: "blur(6px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.7, ease: EASE } },
};

export const stagger = (gap = 0.07, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

/** Container that reveals its <Item> children one after another. */
export function Stagger({ children, className, gap, delay }: { children: ReactNode; className?: string; gap?: number; delay?: number }) {
  return (
    <motion.div variants={stagger(gap, delay)} initial="hidden" animate="show" className={className}>
      {children}
    </motion.div>
  );
}

export function Item({ children, className }: { children: ReactNode; className?: string }) {
  return <motion.div variants={fadeUp} className={className}>{children}</motion.div>;
}

/** Standalone fade-up, optionally triggered when scrolled into view. */
export function Reveal({ children, className, delay = 0, inView }: { children: ReactNode; className?: string; delay?: number; inView?: boolean }) {
  const target = { opacity: 1, y: 0, filter: "blur(0px)" };
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
      {...(inView ? { whileInView: target, viewport: { once: true, margin: "-10% 0px" } } : { animate: target })}
      transition={{ duration: 0.8, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}
