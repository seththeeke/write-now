import type { ReactNode } from "react";
import { cx } from "../ui/classes";
import type { ShareBadge } from "./badges";

const TONES: Record<ShareBadge["tone"], string> = {
  neutral: "bg-ink/10 text-ink",
  shared: "bg-primary/10 text-primary",
  sealed: "bg-amber-100 text-amber-900",
  scheduled: "bg-sky-100 text-sky-900",
};

/** A letter's share state as a small label. */
export function ShareBadgeLabel({ badge }: { badge: ShareBadge }): ReactNode {
  return (
    <span
      className={cx("inline-block rounded-full px-3 py-1 text-sm font-semibold", TONES[badge.tone])}
    >
      {badge.label}
    </span>
  );
}
