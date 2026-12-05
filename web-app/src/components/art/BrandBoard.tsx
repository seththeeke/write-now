import type { ReactNode } from "react";
import { EnvelopeArt } from "./EnvelopeArt";
import { Wordmark } from "./Wordmark";

const SWATCHES = [
  ["paper", "bg-paper"],
  ["blush", "bg-blush"],
  ["rose", "bg-rose"],
  ["coral", "bg-coral"],
  ["primary", "bg-primary"],
  ["primary-strong", "bg-primary-strong"],
  ["ink", "bg-ink"],
  ["muted", "bg-muted"],
] as const;

/** The brand at a glance for the gallery: wordmark, palette, type and art (docs/specs/10-web-experience.md section 2.1). */
export function BrandBoard(): ReactNode {
  return (
    <section className="flex flex-col gap-6 rounded-panel bg-white p-8 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <Wordmark className="text-6xl" />
        <EnvelopeArt className="w-32" />
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Palette">
        {SWATCHES.map(([name, swatch]) => (
          <li key={name} className="flex items-center gap-3">
            <span className={`size-10 rounded-control shadow-soft ring-1 ring-ink/5 ${swatch}`} />
            <span className="text-sm font-medium">{name}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <p className="font-display text-5xl font-semibold tracking-tight">
          Write a letter worth keeping
        </p>
        <p className="text-lg text-muted">
          Inter carries the interface; Fraunces sets the headings; Moon Dance signs the name.
        </p>
      </div>
    </section>
  );
}
