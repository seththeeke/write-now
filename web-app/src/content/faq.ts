/** The FAQ (docs/specs/04-web-app.md section 2.1 rule 3); the home page shows the first three. */
export interface Question {
  id: string;
  question: string;
  answer: string;
}

export const FAQ: readonly Question[] = [
  {
    id: "cost",
    question: "What does WriteNow cost?",
    answer:
      "WriteNow is free. A free account writes three new letters a month and can edit, share, receive and unlock as many as it likes. Premium removes the monthly limit and adds more; it is invitation-only during early access.",
  },
  {
    id: "premium",
    question: "What does Free include, and what does Premium add?",
    answer:
      "Free includes every free stationery design, all 219 handwriting fonts, sharing by link, secret code or QR code, scheduled sharing, folders and the iOS app. Premium adds premium stationery, unlimited letters, copying text from a photo of a paper letter, and writing help.",
  },
  {
    id: "privacy",
    question: "Is personal information in a letter safe, and who can see it?",
    answer:
      "A letter is private until you share it. A letter shared with an email address opens only for that person when signed in; a letter shared with anyone who has the link opens for whoever holds it. WriteNow staff open a letter only when it is reported for abuse. Letters are stored encrypted.",
  },
  {
    id: "sealed",
    question: "How do sealed letters work?",
    answer:
      "When you share with a secret code, the recipient sees an envelope with your name until they enter the eight-character code you give them. You send the code yourself, by any means you like, so the letter and its key travel separately.",
  },
  {
    id: "import",
    question: "How does photo import work, and which files does it take?",
    answer:
      "Premium writers can photograph a paper letter and WriteNow copies its text into a new letter, ready to edit. It takes JPEG, PNG and HEIC photos up to 10 MB, and works best on clear, printed or neatly handwritten pages.",
  },
  {
    id: "delete",
    question: "How do I delete my account?",
    answer:
      "Open Account, choose Delete account and type DELETE to confirm. Your letters, folders, uploads and account are deleted. Letters other people sent you stay with their authors.",
  },
];
