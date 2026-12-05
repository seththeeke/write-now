import type { ReactNode } from "react";

/** A sealed envelope with a heart stamp, drawn in the palette; decorative. */
export function EnvelopeArt({ className }: { className?: string }): ReactNode {
  return (
    <svg viewBox="0 0 120 88" aria-hidden="true" className={className}>
      <rect x="4" y="10" width="112" height="74" rx="10" fill="var(--color-blush)" />
      <path
        d="M4 20 60 56l56-36"
        fill="none"
        stroke="var(--color-rose)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M4 76 46 46M116 76 74 46"
        stroke="var(--color-rose)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="60" cy="54" r="13" fill="var(--color-coral)" />
      <path
        d="M60 61.5c-5-3.4-8-6.3-8-9.3a4.3 4.3 0 0 1 8-2.2 4.3 4.3 0 0 1 8 2.2c0 3-3 5.9-8 9.3Z"
        fill="#fff"
      />
    </svg>
  );
}
