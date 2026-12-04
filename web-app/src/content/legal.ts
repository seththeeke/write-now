/**
 * The privacy policy and terms of use shown at /privacy and /terms. The terms
 * state that objectionable content and abusive users are not tolerated, which
 * every account accepts at sign-up (docs/specs/04-web-app.md section 2.3 rule 3).
 */
export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export const LEGAL_EFFECTIVE_DATE = "December 1, 2026";

export const PRIVACY: readonly LegalSection[] = [
  {
    heading: "What we collect",
    paragraphs: [
      "Your email address, an optional first and last name, and your password, which only our sign-in provider holds and we never see.",
      "The letters you write, the photos you add to them, the stationery and fonts you choose, and the email addresses you share letters with.",
      "Basic records of use, such as when a letter was created, shared or opened, which keep the service working and count letters for the statistics on our home page.",
    ],
  },
  {
    heading: "How we use it",
    paragraphs: [
      "To store, show and deliver your letters, to send the emails you ask for, such as share notices and verification codes, and to keep WriteNow safe from abuse.",
      "We do not sell your information, show advertising, or use your letters to train models. Writing help, for Premium writers who turn it on, sends the text you ask about to the model that answers and keeps nothing beyond your account.",
    ],
  },
  {
    heading: "Who can see your letters",
    paragraphs: [
      "A letter is private until you share it. A letter shared with an email address opens only for that person when signed in; one shared with anyone who has the link opens for whoever holds it; a sealed letter also needs its code.",
      "WriteNow staff open a letter only when it is reported for abuse, to decide on the report.",
    ],
  },
  {
    heading: "Where it is stored",
    paragraphs: [
      "WriteNow runs on Amazon Web Services in the United States. Letters, photos and account records are encrypted at rest and travel only over encrypted connections.",
    ],
  },
  {
    heading: "Your choices",
    paragraphs: [
      "You can edit or delete any letter you wrote, turn off email notices in Account, and delete your account at any time. Deleting your account deletes your letters, folders, uploads and account record; letters others sent you stay with their authors.",
      "Questions about privacy go to support@writenow.social or the contact form.",
    ],
  },
];

export const TERMS: readonly LegalSection[] = [
  {
    heading: "Using WriteNow",
    paragraphs: [
      "WriteNow lets you write letters and share them with people you choose. You need to be at least 13 years old, and you are responsible for your account and for keeping your password private.",
    ],
  },
  {
    heading: "Content and conduct",
    paragraphs: [
      "WriteNow does not tolerate objectionable content or abusive users. You may not use WriteNow to harass, threaten or bully anyone; to send hateful, sexually explicit or violent content; to share content that is illegal or that you have no right to share; or to send spam.",
      "Anyone can block a sender or report a letter. We review every report, remove content that breaks these terms, and suspend or close the accounts responsible.",
    ],
  },
  {
    heading: "Your letters",
    paragraphs: [
      "You own what you write. You give WriteNow permission to store, show and deliver your letters only as needed to run the service for you and the people you share with.",
    ],
  },
  {
    heading: "Free and Premium",
    paragraphs: [
      "Free accounts write three new letters a month. Premium adds the features listed on the pricing page. Premium is invitation-only during early access, and we will describe any price before you are asked to pay one.",
    ],
  },
  {
    heading: "Changes and ending",
    paragraphs: [
      "We may update these terms and will ask you to accept a new version before you continue. You can stop using WriteNow and delete your account at any time. WriteNow is provided as is, without warranties, to the extent the law allows.",
    ],
  },
];
