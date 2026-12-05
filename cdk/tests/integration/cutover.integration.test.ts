import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { liveContext } from "../../cutover/cutover";
import { LEGACY_TABLE_NAMES } from "../../cutover/legacy";
import { preflight } from "../../cutover/steps/data";

/*
 * The cutover's preflight against Prod, read-only (docs/specs/02-infrastructure.md
 * section 7.1 step 1). It reads the legacy stack, which the pipeline's Prod
 * verification role cannot, so it runs only with CUTOVER_PREFLIGHT=1 from a
 * machine with the project profile, before the cutover.
 */
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

describe("cutover preflight against Prod", () => {
  it.skipIf(process.env["CUTOVER_PREFLIGHT"] !== "1")(
    "finds the legacy tables, buckets, retention and both Prod stacks as the cutover expects",
    async () => {
      const result = (await preflight(liveContext(ROOT))) as { items: Record<string, number> };
      expect(Object.keys(result.items).sort()).toEqual([...LEGACY_TABLE_NAMES].sort());
    },
    60_000,
  );
});
