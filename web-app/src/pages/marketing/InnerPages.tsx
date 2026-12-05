import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { ContactForm } from "../../components/marketing/ContactForm";
import { FaqList } from "../../components/marketing/FaqList";
import { ShareShowcase } from "../../components/marketing/home/Showcases";
import { StepsTimeline } from "../../components/marketing/home/StorySections";
import { LegalDocument } from "../../components/marketing/LegalPage";
import { PricingTable } from "../../components/marketing/PricingTable";
import { ActionLink, MarketingSection, PageHeading } from "../../components/marketing/Sections";
import { StationeryGallery } from "../../components/marketing/StationeryGallery";
import { FAQ } from "../../content/faq";
import { PRIVACY, TERMS } from "../../content/legal";
import { usePageMeta } from "../../hooks/usePageMeta";
import { MARKETING_META } from "../../routes/pageMeta";

export function HowItWorksPage(): ReactNode {
  usePageMeta(MARKETING_META["/how-it-works"]);
  return (
    <div>
      <PageHeading
        title="How it works"
        intro="Four steps from a blank page to a letter in someone's hands."
      />
      <MarketingSection id="steps" title="Write, choose, share, keep">
        <StepsTimeline />
      </MarketingSection>
      <MarketingSection id="modes" title="Three ways to share" tone="blush">
        <ShareShowcase />
        <p className="mt-8 text-lg text-muted">
          Schedule any share for a date and time in your own time zone, and choose whether they get
          an email.
        </p>
      </MarketingSection>
      <MarketingSection id="start" title="Start your first letter">
        <ActionLink to="/signup">Start writing</ActionLink>
      </MarketingSection>
    </div>
  );
}

export function PricingPage(): ReactNode {
  usePageMeta(MARKETING_META["/pricing"]);
  return (
    <div>
      <PageHeading
        title="Pricing"
        intro="WriteNow is free to write. Premium adds more for people who write often."
      />
      <div className="mx-auto max-w-6xl px-4 pb-16">
        <PricingTable />
      </div>
    </div>
  );
}

export function StationeryPage(): ReactNode {
  usePageMeta(MARKETING_META["/stationery"]);
  return (
    <div>
      <PageHeading
        title="Stationery"
        intro="Every design, by collection. Choose one to start a letter on it."
      />
      <div className="mx-auto max-w-6xl px-4 pb-16">
        <StationeryGallery />
      </div>
    </div>
  );
}

export function FaqPage(): ReactNode {
  usePageMeta(MARKETING_META["/faq"]);
  return (
    <div>
      <PageHeading
        title="Questions"
        intro="Answers about cost, privacy, sealed letters, photo import and your account."
      />
      <div className="mx-auto max-w-3xl px-4 pb-16">
        <FaqList questions={FAQ} />
      </div>
    </div>
  );
}

export function ContactPage(): ReactNode {
  usePageMeta(MARKETING_META["/contact"]);
  const [params] = useSearchParams();
  return (
    <div>
      <PageHeading title="Contact" intro="Send us a message and we reply by email." />
      <div className="mx-auto max-w-2xl px-4 pt-6 pb-16">
        <ContactForm topic={params.get("topic")} />
      </div>
    </div>
  );
}

export function SupportPage(): ReactNode {
  usePageMeta(MARKETING_META["/support"]);
  return (
    <div>
      <PageHeading
        title="Support"
        intro="Help with the most common questions. For anything else, send us a message."
      />
      <div className="mx-auto max-w-3xl px-4 pb-16">
        <FaqList
          questions={FAQ.filter((item) => ["sealed", "privacy", "delete"].includes(item.id))}
        />
        <p className="mt-6">
          <ActionLink to="/contact">Contact us</ActionLink>
        </p>
      </div>
    </div>
  );
}

export function PrivacyPage(): ReactNode {
  usePageMeta(MARKETING_META["/privacy"]);
  return (
    <LegalDocument
      title="Privacy"
      intro="What WriteNow collects, why, and the choices you have."
      sections={PRIVACY}
    />
  );
}

export function TermsPage(): ReactNode {
  usePageMeta(MARKETING_META["/terms"]);
  return (
    <LegalDocument title="Terms of use" intro="The rules for using WriteNow." sections={TERMS} />
  );
}
