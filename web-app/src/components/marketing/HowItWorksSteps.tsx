import type { ReactNode } from "react";

export const STEPS = [
  {
    title: "Write",
    text: "Write your letter in a page that looks like paper, with headings, lists, color and photos.",
  },
  {
    title: "Choose stationery and a font",
    text: "Pick from over a hundred stationery designs and 219 handwriting fonts.",
  },
  {
    title: "Share by link, code or QR",
    text: "Send a link, seal it with a secret code, or print a QR code. Now, or on a date you choose.",
  },
  {
    title: "They read and keep it",
    text: "Your letter opens exactly as you wrote it, on the web or in the iPhone app, and stays safe.",
  },
];

/** The four steps of docs/specs/04-web-app.md section 2.1 rule 2. */
export function HowItWorksSteps(): ReactNode {
  return (
    <ol className="grid gap-6 md:grid-cols-4">
      {STEPS.map((step, index) => (
        <li key={step.title} className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="font-display text-5xl font-semibold text-coral" aria-hidden="true">
            {index + 1}
          </p>
          <h3 className="mt-2 text-xl font-bold">{step.title}</h3>
          <p className="mt-2">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}

export const SHARE_MODES = [
  {
    title: "By link",
    text: "Anyone with the link can read it, or only the person you name when they sign in.",
  },
  {
    title: "Sealed with a code",
    text: "They see an envelope with your name. The letter opens when they enter the code you give them.",
  },
  {
    title: "By QR code",
    text: "Print it in a card or on a gift. A phone camera opens the letter.",
  },
];

/** The share modes, with unlocking a sealed letter as the reveal. */
export function ShareModes(): ReactNode {
  return (
    <ul className="grid gap-6 md:grid-cols-3">
      {SHARE_MODES.map((mode) => (
        <li key={mode.title} className="rounded-2xl border border-primary/30 bg-white p-6">
          <h3 className="text-xl font-bold">{mode.title}</h3>
          <p className="mt-2">{mode.text}</p>
        </li>
      ))}
    </ul>
  );
}
