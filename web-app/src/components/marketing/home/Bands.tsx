import { motion, useReducedMotion, useScroll } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import { Heart } from "../../art/Doodles";
import { EnvelopeArt } from "../../art/EnvelopeArt";
import { ActionLink } from "../Sections";
import { reveal } from "./reveal";

/** Hearts and envelopes that drift in the closing band: position, size, tilt and pace. */
const DRIFTERS = [
  { kind: "heart", left: "6%", top: "18%", size: "w-8", tilt: -12, time: 6 },
  { kind: "envelope", left: "14%", top: "62%", size: "w-20", tilt: 8, time: 8 },
  { kind: "heart", left: "82%", top: "14%", size: "w-10", tilt: 14, time: 7 },
  { kind: "envelope", left: "76%", top: "58%", size: "w-16", tilt: -10, time: 9 },
  { kind: "heart", left: "48%", top: "8%", size: "w-6", tilt: 4, time: 5 },
] as const;

/** The closing call to action over drifting hearts and envelopes (section 2.2 rule 2.7). */
export function ClosingBand(): ReactNode {
  return (
    <section aria-labelledby="closing-title" className="px-4 py-16">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-panel bg-gradient-to-br from-blush via-rose to-blush px-6 py-20 text-center shadow-lift">
        {DRIFTERS.map((item) => (
          <span
            key={`${item.left}-${item.top}`}
            aria-hidden="true"
            className={`drift absolute ${item.size}`}
            style={
              {
                left: item.left,
                top: item.top,
                "--tilt": `${String(item.tilt)}deg`,
                "--drift-time": `${String(item.time)}s`,
              } as CSSProperties
            }
          >
            {item.kind === "heart" ? (
              <Heart className="w-full" />
            ) : (
              <EnvelopeArt className="w-full" />
            )}
          </span>
        ))}
        <div {...reveal("pop")} className="relative flex flex-col items-center gap-5">
          <h2
            id="closing-title"
            className="max-w-2xl font-display text-4xl font-semibold tracking-tight sm:text-5xl"
          >
            Someone would love a letter from you
          </h2>
          <p className="max-w-xl text-lg text-ink">
            It takes a few minutes to write and a lifetime to keep.
          </p>
          <ActionLink to="/signup">Start writing</ActionLink>
        </div>
      </div>
    </section>
  );
}

const FLIGHT = "M78 40 C 98 120, 20 160, 12 260 S 70 420, 90 520 S 8 680, 14 780 S 80 920, 60 990";

/**
 * The paper plane's dashed path down the page between sections (section 2.2 rule
 * 2.1), drawn as the page scrolls; drawn whole with reduced motion, and only on
 * wide screens, where it has room beside the content.
 */
export function FlightPath(): ReactNode {
  const { scrollYProgress } = useScroll();
  const still = useReducedMotion() === true;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 1000"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 -z-10 hidden h-full w-full lg:block"
    >
      <defs>
        <mask id="flight-drawn">
          <motion.path
            d={FLIGHT}
            fill="none"
            stroke="#fff"
            strokeWidth="6"
            vectorEffect="non-scaling-stroke"
            style={still ? {} : { pathLength: scrollYProgress }}
          />
        </mask>
      </defs>
      <path
        d={FLIGHT}
        mask="url(#flight-drawn)"
        fill="none"
        stroke="var(--color-rose)"
        strokeWidth="2.5"
        strokeDasharray="6 10"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
