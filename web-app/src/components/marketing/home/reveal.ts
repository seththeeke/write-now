import { useEffect, type CSSProperties } from "react";

/**
 * Scroll reveals for the marketing pages (docs/specs/10-web-experience.md section
 * 2.2 rule 2). Elements carry `data-reveal`, which CSS hides only once the page
 * has the `can-animate` class: the prerendered HTML stays visible without
 * scripts, and with reduced motion nothing is ever hidden or moved.
 */

/** The class on `<html>` that lets marketing sections animate in. */
export const CAN_ANIMATE = "can-animate";

/**
 * The props of an element that reveals as it scrolls into view, after `delay`
 * milliseconds, settling at the `rest` transform (none by default).
 */
export function reveal(
  variant: "rise" | "fan-left" | "fan-right" | "tilt" | "pop" = "rise",
  delay = 0,
  rest = "none",
): { "data-reveal": string; style: CSSProperties } {
  return {
    "data-reveal": variant,
    style: { "--reveal-delay": `${String(delay)}ms`, "--reveal-rest": rest } as CSSProperties,
  };
}

/** Marks the page as able to animate, then reveals each `data-reveal` element as it enters the viewport. */
export function useRevealObserver(): void {
  useEffect(() => {
    if (
      typeof window.matchMedia !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }
    if (typeof IntersectionObserver === "undefined") return undefined;
    const root = document.documentElement;
    root.classList.add(CAN_ANIMATE);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.2, rootMargin: "0px 0px -8% 0px" },
    );
    const watch = (): void => {
      for (const element of document.querySelectorAll("[data-reveal]:not(.is-in)"))
        observer.observe(element);
    };
    watch();
    /* Sections that render after data arrives, such as the statistics, are watched as they appear. */
    const added = new MutationObserver(watch);
    added.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      added.disconnect();
      root.classList.remove(CAN_ANIMATE);
    };
  }, []);
}
