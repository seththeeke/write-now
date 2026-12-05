import { useReducedMotion, type Transition } from "motion/react";

/**
 * The shared motion of the site (docs/specs/10-web-experience.md section 2.1 rule 4):
 * one spring for things that move, durations from hover to page section, and
 * the easing of fades. With reduced motion every transition is instant.
 */
export const SPRING: Transition = { type: "spring", stiffness: 380, damping: 32, mass: 0.8 };
export const GENTLE: Transition = { type: "spring", stiffness: 160, damping: 24 };
export const DURATION = { hover: 0.15, panel: 0.3, section: 0.6 } as const;
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const INSTANT: Transition = { duration: 0 };

/** A transition that is instant when the user asks for reduced motion. */
export function useTransition(transition: Transition = SPRING): Transition {
  return useReducedMotion() === true ? INSTANT : transition;
}

/** Whether elements may move: false when the user asks for reduced motion. */
export function useMotionAllowed(): boolean {
  return useReducedMotion() !== true;
}

/** The props of a motion element that fades and rises into place once, as it scrolls into view. */
export interface RevealProps {
  initial?: { opacity: number; y: number };
  whileInView?: { opacity: number; y: number };
  viewport?: { once: boolean; amount: number };
  transition?: Transition;
}

/** Fade and rise into place once, as a section scrolls into view. */
export function revealProps(allowed: boolean, delay = 0): RevealProps {
  return allowed
    ? {
        initial: { opacity: 0, y: 28 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.25 },
        transition: { duration: DURATION.section, ease: EASE_OUT, delay },
      }
    : {};
}
