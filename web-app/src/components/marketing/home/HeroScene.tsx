import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { HERO_LETTER } from "../../../content/exampleLetters";
import { Heart, PaperPlane, Sprig, Stamp } from "../../art/Doodles";
import { EnvelopeArt } from "../../art/EnvelopeArt";
import { ActionLink } from "../Sections";
import { TypingLetter } from "../TypingLetter";

/** The hero's words and calls to action. */
function HeroCopy(): ReactNode {
  return (
    <div className="relative z-10 flex flex-col gap-6">
      <p className="inline-flex w-fit items-center gap-2 rounded-full bg-white/80 px-4 py-1.5 text-sm font-semibold text-primary-strong shadow-soft">
        <Heart className="w-4" /> Letters, on real stationery
      </p>
      <h1 className="font-display text-5xl leading-[1.05] font-semibold tracking-tight text-ink sm:text-6xl lg:text-7xl">
        Write a letter <span className="text-primary">worth keeping</span>
      </h1>
      <p className="max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
        Real stationery, handwriting fonts and a letter that opens exactly as you wrote it. Share it
        by link, secret code or QR code, now or on the day it matters.
      </p>
      <div className="flex flex-wrap gap-3">
        <ActionLink to="/signup">Start writing</ActionLink>
        <ActionLink to="/how-it-works" variant="secondary">
          How it works
        </ActionLink>
      </div>
    </div>
  );
}

/**
 * The hero (docs/specs/10-web-experience.md section 2.2 rule 2.1): the letter
 * types itself, then, as the page scrolls, folds into an envelope that a heart
 * stamp seals, and a paper plane leaves it. With reduced motion the scene rests
 * with every piece in view.
 */
export function HeroScene(): ReactNode {
  const stage = useRef<HTMLDivElement>(null);
  const still = useReducedMotion() === true;
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start start", "end start"] });
  const letterScale = useTransform(scrollYProgress, [0, 0.4], [1, 0.62]);
  const letterY = useTransform(scrollYProgress, [0, 0.4], ["0%", "46%"]);
  const letterRotate = useTransform(scrollYProgress, [0, 0.4], [0, -3]);
  const letterOpacity = useTransform(scrollYProgress, [0.36, 0.44], [1, 0]);
  const envelopeOpacity = useTransform(scrollYProgress, [0.12, 0.26], [0, 1]);
  const envelopeY = useTransform(scrollYProgress, [0.12, 0.26], [90, 0]);
  const stampScale = useTransform(scrollYProgress, [0.42, 0.5], [0, 1]);
  const stampRotate = useTransform(scrollYProgress, [0.42, 0.5], [-40, 12]);
  const planeX = useTransform(scrollYProgress, [0.5, 0.92], ["0%", "230%"]);
  const planeY = useTransform(scrollYProgress, [0.5, 0.92], ["0%", "-280%"]);
  const planeRotate = useTransform(scrollYProgress, [0.5, 0.92], [-6, -22]);
  const planeOpacity = useTransform(scrollYProgress, [0.48, 0.54, 0.86, 0.96], [0, 1, 1, 0]);
  return (
    <section
      ref={stage}
      aria-label="Write a letter worth keeping"
      className={still ? "relative" : "relative md:h-[170vh]"}
    >
      <div className={still ? "" : "md:sticky md:top-0 md:flex md:h-screen md:items-center"}>
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-10 pb-16 md:grid-cols-2 md:pt-0">
          <HeroCopy />
          <div className="relative mx-auto w-full max-w-md">
            <div
              aria-hidden="true"
              className="absolute -inset-10 -z-10 rounded-full bg-rose/50 blur-3xl"
            />
            <Sprig className="absolute -top-10 -left-8 z-20 w-16 rotate-[-18deg]" />
            <motion.div
              style={
                still
                  ? {}
                  : { scale: letterScale, y: letterY, rotate: letterRotate, opacity: letterOpacity }
              }
              className="relative z-10 overflow-hidden rounded-card shadow-float"
            >
              <TypingLetter letter={HERO_LETTER} />
            </motion.div>
            <motion.div
              style={still ? {} : { opacity: envelopeOpacity, y: envelopeY }}
              className={
                still
                  ? "absolute -right-6 -bottom-10 z-20 w-36"
                  : "absolute inset-x-[6%] -bottom-[14%] z-20"
              }
            >
              <EnvelopeArt className="w-full drop-shadow-xl" />
              <motion.div
                style={still ? {} : { scale: stampScale, rotate: stampRotate }}
                className="absolute -top-6 -right-4 w-1/4"
              >
                <Stamp className="w-full" />
              </motion.div>
              <motion.div
                style={
                  still ? {} : { x: planeX, y: planeY, rotate: planeRotate, opacity: planeOpacity }
                }
                className={
                  still ? "absolute -top-16 -left-20 w-16" : "absolute -top-[10%] left-[30%] w-1/3"
                }
              >
                <PaperPlane className="w-full drop-shadow-md" />
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
