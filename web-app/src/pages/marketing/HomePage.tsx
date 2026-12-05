import type { ReactNode } from "react";
import { FaqList } from "../../components/marketing/FaqList";
import { ClosingBand, FlightPath } from "../../components/marketing/home/Bands";
import { HeroScene } from "../../components/marketing/home/HeroScene";
import { useRevealObserver } from "../../components/marketing/home/reveal";
import { ImportDemo, ShareShowcase } from "../../components/marketing/home/Showcases";
import { ExamplesFan, StepsTimeline } from "../../components/marketing/home/StorySections";
import { PricingTable } from "../../components/marketing/PricingTable";
import { ActionLink, MarketingSection } from "../../components/marketing/Sections";
import { StatsBand } from "../../components/marketing/StatsBand";
import { FAQ } from "../../content/faq";
import { usePageMeta } from "../../hooks/usePageMeta";
import { MARKETING_META } from "../../routes/pageMeta";

/**
 * `/`: the story of a letter, top to bottom (docs/specs/10-web-experience.md
 * section 2.2), with the content of docs/specs/04-web-app.md section 2.1 rule 2.
 */
export function HomePage(): ReactNode {
  usePageMeta(MARKETING_META["/"]);
  useRevealObserver();
  return (
    <div className="relative isolate overflow-x-clip">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-20 h-[90vh] bg-gradient-to-b from-blush via-paper to-paper"
      />
      <FlightPath />
      <HeroScene />
      <MarketingSection
        id="examples"
        eyebrow="Real letters"
        title="Letters people keep"
        intro="Every letter keeps its stationery, its handwriting and its layout, on any screen."
      >
        <ExamplesFan />
      </MarketingSection>
      <MarketingSection id="how" eyebrow="Four steps" title="How it works" tone="blush">
        <StepsTimeline />
      </MarketingSection>
      <MarketingSection
        id="share"
        eyebrow="Link, code or QR"
        title="Share it your way"
        intro="Unlock a sealed letter: the envelope stays closed until the code goes in, then the letter unfolds."
      >
        <ShareShowcase />
      </MarketingSection>
      <MarketingSection
        id="import"
        eyebrow="Premium"
        title="Copy text from a photo of a paper letter"
        intro="Photograph a letter you received or wrote on paper, and WriteNow copies its words into a new letter, ready to keep and share. A Premium feature."
        tone="blush"
      >
        <ImportDemo />
        <p className="mt-8">
          <ActionLink to="/pricing" variant="secondary">
            See Premium
          </ActionLink>
        </p>
      </MarketingSection>
      <StatsBand />
      <MarketingSection id="pricing" eyebrow="Pricing" title="Free to write">
        <PricingTable />
      </MarketingSection>
      <MarketingSection id="faq" eyebrow="Good to know" title="Questions" tone="blush">
        <FaqList questions={FAQ.slice(0, 3)} />
        <p className="mt-6">
          <ActionLink to="/faq" variant="secondary">
            All questions
          </ActionLink>
        </p>
      </MarketingSection>
      <ClosingBand />
    </div>
  );
}
