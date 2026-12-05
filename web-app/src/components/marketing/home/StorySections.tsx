import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { EXAMPLE_LETTERS } from "../../../content/exampleLetters";
import { OpenEnvelope, PaperPlane, Pen, Swatches } from "../../art/Doodles";
import { LetterSurface } from "../../letter/LetterSurface";
import { STEPS } from "../HowItWorksSteps";
import { reveal } from "./reveal";

/** The rest position of each fanned letter: left, center, right. */
const FAN = [
  { variant: "fan-left", rest: "rotate(-7deg) translateY(24px)", drift: [40, -20] },
  { variant: "pop", rest: "none", drift: [0, 0] },
  { variant: "fan-right", rest: "rotate(7deg) translateY(24px)", drift: [-40, 20] },
] as const;

/** One letter of the fan, drifting a little against the scroll. */
export function FannedLetter({
  index,
  progress,
}: {
  index: number;
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
}): ReactNode {
  const fan = FAN[index] ?? FAN[1];
  const letter = EXAMPLE_LETTERS[index];
  const y = useTransform(progress, [0, 1], [...fan.drift]);
  const still = useReducedMotion() === true;
  if (letter === undefined) return null;
  return (
    <motion.li style={still ? {} : { y }} className={index === 1 ? "z-10" : ""}>
      <div {...reveal(fan.variant, index * 120, fan.rest)} className="rounded-card shadow-float">
        <LetterSurface
          label={letter.label}
          font={letter.font}
          stationeryKey={letter.stationeryKey}
          content={letter.content}
        />
      </div>
    </motion.li>
  );
}

/** Three example letters that fan out from a stack, with light parallax (section 2.2 rule 2.2). */
export function ExamplesFan(): ReactNode {
  const list = useRef<HTMLUListElement>(null);
  const { scrollYProgress } = useScroll({ target: list, offset: ["start end", "end start"] });
  return (
    <ul ref={list} className="grid gap-8 md:grid-cols-3 md:gap-4">
      {EXAMPLE_LETTERS.map((letter, index) => (
        <FannedLetter key={letter.id} index={index} progress={scrollYProgress} />
      ))}
    </ul>
  );
}

const STEP_ART = [Pen, Swatches, PaperPlane, OpenEnvelope];

/** The four steps, revealed one after another along a dashed line (section 2.2 rule 2.3). */
export function StepsTimeline({ steps = STEPS }: { steps?: typeof STEPS }): ReactNode {
  return (
    <ol className="relative grid gap-6 md:grid-cols-4">
      <li
        aria-hidden="true"
        className="pointer-events-none absolute top-16 right-[12%] left-[12%] hidden border-t-2 border-dashed border-rose md:block"
      />
      {steps.map((step, index) => {
        const Art = STEP_ART[index] ?? Pen;
        return (
          <li
            key={step.title}
            {...reveal("rise", index * 140)}
            className="group relative flex flex-col items-center gap-3 rounded-panel bg-white p-7 text-center shadow-soft transition-shadow duration-300 hover:shadow-lift"
          >
            <span className="flex size-24 items-center justify-center rounded-full bg-blush transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-3 motion-reduce:transition-none">
              <Art className="w-14" />
            </span>
            <span className="text-sm font-semibold text-primary">Step {index + 1}</span>
            <h3 className="text-xl font-semibold">{step.title}</h3>
            <p className="text-muted">{step.text}</p>
          </li>
        );
      })}
    </ol>
  );
}
