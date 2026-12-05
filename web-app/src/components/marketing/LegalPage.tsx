import type { ReactNode } from "react";
import { LEGAL_EFFECTIVE_DATE, type LegalSection } from "../../content/legal";
import { PageHeading } from "./Sections";

/** A legal document: a heading, its effective date and numbered sections. */
export function LegalDocument({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: string;
  sections: readonly LegalSection[];
}): ReactNode {
  return (
    <div>
      <PageHeading title={title} intro={intro} />
      <div className="mx-auto max-w-3xl px-4 pt-6 pb-16">
        <p className="inline-flex rounded-full bg-blush px-4 py-1 text-sm font-medium text-primary-strong">
          Effective {LEGAL_EFFECTIVE_DATE}.
        </p>
        {sections.map((section, index) => (
          <section key={section.heading} className="mt-8">
            <h2 className="text-2xl font-semibold">
              {index + 1}. {section.heading}
            </h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-3 leading-relaxed">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
