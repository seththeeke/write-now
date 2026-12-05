import { useEffect, useState, type ReactNode } from "react";
import { Heart } from "../../art/Doodles";
import { EnvelopeArt } from "../../art/EnvelopeArt";
import { ShareArt } from "../../art/ShareArt";
import { SHARE_MODES } from "../HowItWorksSteps";
import { reveal } from "./reveal";

const CODE = "K7MPQ2XA";

/** Whether the visitor asked for reduced motion. */
const reducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Whether the page shows everything at once: reduced motion, or no way to observe scrolling. */
const showAtOnce = (): boolean => typeof IntersectionObserver === "undefined" || reducedMotion();

/**
 * Whether an element has scrolled into view, once; true from the start without
 * motion or an observer. The ref is a callback, so an element that renders
 * later, once its data arrives, is still observed.
 */
export function useSeen(): [(element: Element | null) => void, boolean] {
  const [element, setElement] = useState<Element | null>(null);
  const [seen, setSeen] = useState(showAtOnce);
  useEffect(() => {
    if (element === null || seen) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting === true) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [element, seen]);
  return [setElement, seen];
}

/** A sealed envelope that opens once its code has typed itself (section 2.2 rule 2.4). */
export function UnlockDemo(): ReactNode {
  const [ref, seen] = useSeen();
  /* With reduced motion the code is in place and the envelope open from the start. */
  const [typed, setTyped] = useState(() => (reducedMotion() ? CODE.length : 0));
  useEffect(() => {
    if (!seen || typed >= CODE.length) return undefined;
    const timer = setTimeout(() => {
      setTyped((count) => count + 1);
    }, 160);
    return () => {
      clearTimeout(timer);
    };
  }, [seen, typed]);
  const open = typed >= CODE.length;
  return (
    <div ref={ref} aria-hidden="true" className="flex flex-col items-center gap-4 pt-2">
      <div className="relative w-40" style={{ perspective: "600px" }}>
        <div
          className={`absolute inset-x-4 top-2 h-20 rounded-md bg-white shadow-soft transition-transform duration-700 motion-reduce:transition-none ${open ? "-translate-y-10" : "translate-y-2"}`}
        >
          <p className="p-3 font-script text-2xl text-ink">Dear Jo,</p>
        </div>
        <EnvelopeArt className="relative w-full" />
      </div>
      <p className="flex gap-1 font-mono text-lg tracking-widest">
        {CODE.split("").map((letter, index) => (
          <span
            key={`${letter}-${String(index)}`}
            className={`flex h-9 w-7 items-center justify-center rounded-md ${index < typed ? "bg-blush text-ink" : "bg-paper text-transparent"}`}
          >
            {letter}
          </span>
        ))}
      </p>
    </div>
  );
}

/** The three ways to share, as cards that tilt in, with the sealed card playing the unlock. */
export function ShareShowcase(): ReactNode {
  return (
    <ul className="grid gap-6 md:grid-cols-3">
      {SHARE_MODES.map((mode, index) => (
        <li
          key={mode.title}
          {...reveal("tilt", index * 140, index === 1 ? "translateY(-12px)" : "none")}
          className="flex flex-col gap-3 rounded-panel bg-white p-7 shadow-soft transition duration-300 hover:-rotate-1 hover:shadow-lift motion-reduce:transition-none"
        >
          <h3 className="text-xl font-semibold">{mode.title}</h3>
          <p className="text-muted">{mode.text}</p>
          {index === 1 ? <UnlockDemo /> : <ShareArt kind={index === 0 ? "link" : "qr"} />}
        </li>
      ))}
    </ul>
  );
}

/** A photo of a handwritten letter, scanned by a moving light into typed lines (section 2.2 rule 2.5). */
export function ImportDemo(): ReactNode {
  return (
    <div aria-hidden="true" className="grid items-center gap-6 sm:grid-cols-2">
      <div className="relative mx-auto aspect-[4/5] w-full max-w-xs overflow-hidden rounded-card bg-[#f4ece1] p-6 shadow-lift [transform:rotate(-3deg)]">
        {[70, 85, 60, 90, 75, 50].map((width, line) => (
          <svg
            key={width * (line + 1)}
            viewBox="0 0 200 16"
            className="mb-5 block"
            style={{ width: `${String(width)}%` }}
          >
            <path
              d="M2 10c12-8 20 6 34-2s22 6 36-2 22 6 38-1 24 5 40-2 20 4 48-1"
              fill="none"
              stroke="var(--color-ink)"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.7"
            />
          </svg>
        ))}
        <span className="scan-light absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-coral/30 to-transparent" />
      </div>
      <div className="flex flex-col gap-3 rounded-card bg-white p-6 shadow-soft">
        {[
          "Dear Grandma,",
          "Thank you for the scarf.",
          "It keeps me warm every day.",
          "Love, Sam",
        ].map((line, index) => (
          <p
            key={line}
            {...reveal("rise", 300 + index * 220)}
            className="font-script text-2xl text-ink"
          >
            {line}
          </p>
        ))}
        <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-success">
          <Heart className="w-4" /> 98% confident
        </p>
      </div>
    </div>
  );
}
