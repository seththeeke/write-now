import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const reduced = vi.hoisted((): { value: boolean | null } => ({ value: false }));
vi.mock("motion/react", () => ({ useReducedMotion: () => reduced.value }));

const { INSTANT, revealProps, SPRING, useMotionAllowed, useTransition } =
  await import("../../src/motion");

describe("motion helpers", () => {
  it("move with the shared spring unless the user asks for reduced motion", () => {
    reduced.value = false;
    expect(renderHook(() => useTransition()).result.current).toBe(SPRING);
    expect(renderHook(() => useMotionAllowed()).result.current).toBe(true);
    reduced.value = null;
    expect(renderHook(() => useMotionAllowed()).result.current).toBe(true);
    reduced.value = true;
    expect(renderHook(() => useTransition()).result.current).toBe(INSTANT);
    expect(renderHook(() => useMotionAllowed()).result.current).toBe(false);
  });

  it("reveal sections once on scroll, and not at all without motion", () => {
    expect(revealProps(true, 0.2)).toMatchObject({
      initial: { opacity: 0, y: 28 },
      whileInView: { opacity: 1, y: 0 },
      viewport: { once: true },
      transition: { delay: 0.2 },
    });
    expect(revealProps(false)).toEqual({});
  });
});
