import type { ReactNode } from "react";
import { LetterSurface } from "../../components/letter/LetterSurface";
import { FaqList } from "../../components/marketing/FaqList";
import { HowItWorksSteps, ShareModes } from "../../components/marketing/HowItWorksSteps";
import { PricingTable } from "../../components/marketing/PricingTable";
import { ActionLink, MarketingSection } from "../../components/marketing/Sections";
import { StatsBand } from "../../components/marketing/StatsBand";
import { TypingLetter } from "../../components/marketing/TypingLetter";
import { EXAMPLE_LETTERS, HERO_LETTER } from "../../content/exampleLetters";
import { FAQ } from "../../content/faq";
import { usePageMeta } from "../../hooks/usePageMeta";
import { MARKETING_META } from "../../routes/pageMeta";

/** `/`: the home page, top to bottom as docs/specs/04-web-app.md section 2.1 rule 2 lists it. */
export function HomePage(): ReactNode {
  usePageMeta(MARKETING_META["/"]);
  return (
    <div>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-2 md:py-20">
        <div className="flex flex-col gap-5">
          <h1 className="font-display text-6xl font-semibold tracking-tight text-ink md:text-7xl">
            Write a letter worth keeping
          </h1>
          <p className="text-xl">
            Real stationery, handwriting fonts and a letter that opens exactly as you wrote it.
            Share it by link, secret code or QR code, now or on the day it matters.
          </p>
          <div className="flex flex-wrap gap-3">
            <ActionLink to="/signup">Start writing</ActionLink>
            <ActionLink to="/how-it-works" variant="secondary">
              How it works
            </ActionLink>
          </div>
        </div>
        <TypingLetter letter={HERO_LETTER} />
      </section>
      <MarketingSection id="examples" title="Letters people keep" tone="white">
        <div className="grid gap-8 md:grid-cols-3">
          {EXAMPLE_LETTERS.map((letter) => (
            <LetterSurface
              key={letter.id}
              label={letter.label}
              font={letter.font}
              stationeryKey={letter.stationeryKey}
              content={letter.content}
            />
          ))}
        </div>
      </MarketingSection>
      <MarketingSection id="how" title="How it works">
        <HowItWorksSteps />
      </MarketingSection>
      <MarketingSection
        id="share"
        title="Share it your way"
        intro="Unlock a sealed letter: the envelope stays closed until the code goes in, then the letter unfolds."
        tone="white"
      >
        <ShareModes />
      </MarketingSection>
      <MarketingSection
        id="import"
        title="Copy text from a photo of a paper letter"
        intro="Photograph a letter you received or wrote on paper, and WriteNow copies its words into a new letter, ready to keep and share. A Premium feature."
      >
        <ActionLink to="/pricing" variant="secondary">
          See Premium
        </ActionLink>
      </MarketingSection>
      <StatsBand />
      <MarketingSection id="pricing" title="Free to write" tone="white">
        <PricingTable />
      </MarketingSection>
      <MarketingSection id="faq" title="Questions">
        <FaqList questions={FAQ.slice(0, 3)} />
        <p className="mt-6">
          <ActionLink to="/faq" variant="secondary">
            All questions
          </ActionLink>
        </p>
      </MarketingSection>
    </div>
  );
}
