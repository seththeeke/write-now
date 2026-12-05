import type { ReactNode } from "react";
import { PLAN_ROWS, PREMIUM_ACCESS_NOTE } from "../../content/pricing";
import { reveal } from "./home/reveal";
import { ActionLink } from "./Sections";

/** Free and Premium side by side (docs/specs/05-premium-experience-with-transaction.md section 2.4 rule 5). */
export function PricingTable(): ReactNode {
  return (
    <div className="flex flex-col gap-6">
      <div {...reveal()} className="overflow-hidden rounded-panel bg-white shadow-lift">
        <table className="w-full text-left text-sm sm:text-base">
          <caption className="sr-only">What Free and Premium include</caption>
          <thead>
            <tr className="bg-blush/60">
              <th scope="col" className="p-3 font-semibold sm:p-5">
                Feature
              </th>
              <th scope="col" className="p-3 font-display text-xl font-semibold sm:p-5">
                Free
              </th>
              <th
                scope="col"
                className="bg-rose/50 p-3 font-display text-xl font-semibold text-primary-strong sm:p-5"
              >
                Premium
              </th>
            </tr>
          </thead>
          <tbody>
            {PLAN_ROWS.map((row) => (
              <tr
                key={row.feature}
                className="border-t border-blush transition-colors hover:bg-paper motion-reduce:transition-none"
              >
                <th scope="row" className="p-3 font-normal sm:p-5">
                  {row.feature}
                </th>
                <td className="p-3 text-muted sm:p-5">{row.free}</td>
                <td className="bg-blush/40 p-3 font-medium sm:p-5">{row.premium}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-muted">{PREMIUM_ACCESS_NOTE}</p>
      <div className="flex flex-wrap gap-3">
        <ActionLink to="/signup">Start writing free</ActionLink>
        <ActionLink to="/contact?topic=premium" variant="secondary">
          Request Premium access
        </ActionLink>
      </div>
    </div>
  );
}
