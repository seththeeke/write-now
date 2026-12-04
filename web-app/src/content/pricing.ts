/** Free and Premium as docs/specs/05-premium-experience-with-transaction.md section 2.3 gates them. */
export interface PlanRow {
  feature: string;
  free: string;
  premium: string;
}

export const PLAN_ROWS: readonly PlanRow[] = [
  { feature: "New letters, including imports", free: "3 a month", premium: "Unlimited" },
  {
    feature: "Editing, sharing, receiving, unlocking, folders, scheduling",
    free: "Unlimited",
    premium: "Unlimited",
  },
  { feature: "Free stationery and all handwriting fonts", free: "Included", premium: "Included" },
  { feature: "Premium stationery", free: "Preview only", premium: "Included" },
  {
    feature: "Copy text from a photo of a paper letter",
    free: "Not included",
    premium: "Included",
  },
  { feature: "Writing help", free: "Not included", premium: "Included" },
];

export const PREMIUM_ACCESS_NOTE =
  "Premium is invitation-only during early access. Request access and we will be in touch.";
