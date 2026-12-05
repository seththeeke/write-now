import type { ReactNode } from "react";

/* Small decorative drawings in the palette (docs/specs/10-web-experience.md section 2.2 rule 3); each is hidden from assistive technology. */

interface ArtProps {
  className?: string;
}

/** A folded paper plane, flying right. */
export function PaperPlane({ className }: ArtProps): ReactNode {
  return (
    <svg viewBox="0 0 64 48" aria-hidden="true" className={className}>
      <path
        d="M2 22 62 2 40 46 30 30Z"
        fill="#fff"
        stroke="var(--color-ink)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M62 2 30 30l-4 14 14-14"
        fill="var(--color-rose)"
        stroke="var(--color-ink)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M2 22 30 30" stroke="var(--color-ink)" strokeWidth="2" />
    </svg>
  );
}

/** A heart, filled coral or outlined. */
export function Heart({ className, outline = false }: ArtProps & { outline?: boolean }): ReactNode {
  return (
    <svg viewBox="0 0 32 28" aria-hidden="true" className={className}>
      <path
        d="M16 26C6 19 2 14 2 9a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-4 10-14 17Z"
        fill={outline ? "none" : "var(--color-coral)"}
        stroke="var(--color-coral)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A postage stamp with a heart, its edge perforated. */
export function Stamp({ className }: ArtProps): ReactNode {
  return (
    <svg viewBox="0 0 48 56" aria-hidden="true" className={className}>
      <rect
        x="2"
        y="2"
        width="44"
        height="52"
        rx="3"
        fill="#fff"
        stroke="var(--color-rose)"
        strokeWidth="3"
        strokeDasharray="3 3"
      />
      <rect x="9" y="9" width="30" height="38" rx="2" fill="var(--color-blush)" />
      <path
        d="M24 38c-7-4.8-10-8.3-10-11.7a5 5 0 0 1 10-1.6 5 5 0 0 1 10 1.6c0 3.4-3 6.9-10 11.7Z"
        fill="var(--color-coral)"
      />
    </svg>
  );
}

/** A sprig of flowers. */
export function Sprig({ className }: ArtProps): ReactNode {
  return (
    <svg viewBox="0 0 60 80" aria-hidden="true" className={className}>
      <path
        d="M30 78C30 54 26 34 14 14M30 50c6-10 14-16 24-18"
        fill="none"
        stroke="#7c9a7e"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <ellipse cx="22" cy="40" rx="7" ry="3.5" transform="rotate(-40 22 40)" fill="#9bb59c" />
      <ellipse cx="40" cy="60" rx="7" ry="3.5" transform="rotate(30 40 60)" fill="#9bb59c" />
      <circle cx="14" cy="13" r="8" fill="var(--color-rose)" />
      <circle cx="14" cy="13" r="3.5" fill="var(--color-coral)" />
      <circle
        cx="54"
        cy="31"
        r="6"
        fill="var(--color-blush)"
        stroke="var(--color-rose)"
        strokeWidth="2"
      />
    </svg>
  );
}

/** An open envelope with a letter rising out of it. */
export function OpenEnvelope({ className }: ArtProps): ReactNode {
  return (
    <svg viewBox="0 0 80 72" aria-hidden="true" className={className}>
      <path d="M6 34 40 8l34 26" fill="var(--color-rose)" />
      <rect
        x="16"
        y="14"
        width="48"
        height="40"
        rx="3"
        fill="#fff"
        stroke="var(--color-rose)"
        strokeWidth="2"
      />
      <path
        d="M24 26h32M24 34h24M24 42h28"
        stroke="var(--color-muted)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M6 34v30a4 4 0 0 0 4 4h60a4 4 0 0 0 4-4V34L40 56Z"
        fill="var(--color-blush)"
        stroke="var(--color-rose)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A fountain pen nib, writing. */
export function Pen({ className }: ArtProps): ReactNode {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <path
        d="M44 6 58 20 26 52 8 58l6-18Z"
        fill="var(--color-blush)"
        stroke="var(--color-ink)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M14 40l10 10M38 12l14 14" stroke="var(--color-ink)" strokeWidth="2.5" />
      <circle cx="19" cy="45" r="2.5" fill="var(--color-coral)" />
      <path
        d="M4 62c8-4 14-4 22-1"
        fill="none"
        stroke="var(--color-coral)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Three stacked stationery swatches, for choosing paper and a font. */
export function Swatches({ className }: ArtProps): ReactNode {
  return (
    <svg viewBox="0 0 72 64" aria-hidden="true" className={className}>
      <rect
        x="6"
        y="14"
        width="34"
        height="44"
        rx="4"
        transform="rotate(-12 23 36)"
        fill="var(--color-rose)"
      />
      <rect
        x="20"
        y="8"
        width="34"
        height="44"
        rx="4"
        fill="#fff"
        stroke="var(--color-rose)"
        strokeWidth="2"
      />
      <rect
        x="34"
        y="12"
        width="34"
        height="44"
        rx="4"
        transform="rotate(10 51 34)"
        fill="var(--color-blush)"
        stroke="var(--color-coral)"
        strokeWidth="2"
      />
      <text x="44" y="42" fontFamily="var(--font-script)" fontSize="18" fill="var(--color-coral)">
        Aa
      </text>
    </svg>
  );
}
