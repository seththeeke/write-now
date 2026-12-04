import type { ReactNode } from "react";
import { PLAN_ROWS, PREMIUM_ACCESS_NOTE } from "../../content/pricing";
import { ActionLink } from "./Sections";

/** Free and Premium side by side (docs/specs/05-premium-experience-with-transaction.md section 2.4 rule 5). */
export function PricingTable(): ReactNode {
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl bg-white">
        <table className="w-full text-left text-sm sm:text-base">
          <caption className="sr-only">What Free and Premium include</caption>
          <thead>
            <tr className="border-b border-ink/20">
              <th scope="col" className="p-2 sm:p-4">
                Feature
              </th>
              <th scope="col" className="p-2 sm:p-4">
                Free
              </th>
              <th scope="col" className="p-2 sm:p-4">
                Premium
              </th>
            </tr>
          </thead>
          <tbody>
            {PLAN_ROWS.map((row) => (
              <tr key={row.feature} className="border-b border-ink/10 last:border-0">
                <th scope="row" className="p-2 font-normal sm:p-4">
                  {row.feature}
                </th>
                <td className="p-2 sm:p-4">{row.free}</td>
                <td className="p-2 sm:p-4">{row.premium}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>{PREMIUM_ACCESS_NOTE}</p>
      <div className="flex flex-wrap gap-3">
        <ActionLink to="/signup">Start writing free</ActionLink>
        <ActionLink to="/contact?topic=premium" variant="secondary">
          Request Premium access
        </ActionLink>
      </div>
    </div>
  );
}
