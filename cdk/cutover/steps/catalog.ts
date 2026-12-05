import { ScanCommand, type AttributeValue } from "@aws-sdk/client-dynamodb";
import type { CutoverContext, StepResult } from "../context";

const CATALOG = "backend/data/stationery";

interface CatalogEntry {
  id: string;
  key: string;
  name: string;
  category: string;
  tier: string;
  orientation: string;
  sortOrder: number;
}

/** A legacy item's id, key (without the `stationary/` folder) and tier (docs/legacy/README.md section 2.3). */
export function legacyEntry(item: Record<string, AttributeValue>): {
  id: string;
  key: string;
  tier: string;
} {
  const text = (name: string): string => item[name]?.S ?? "";
  return {
    id: text("id"),
    key: text("stationaryKey").replace(/^stationary\//, ""),
    tier: text("membershipTier") || "FREE",
  };
}

/** A new catalog entry for an item the repository lacks, named from its key for the owner to edit. */
export function newEntry(legacy: { id: string; key: string; tier: string }): CatalogEntry {
  const parts = legacy.key.split("/");
  const file = (parts[parts.length - 1] ?? legacy.key).replace(/\.[a-z]+$/i, "");
  const words = file.replace(/[-_]+/g, " ").trim();
  return {
    id: legacy.id,
    key: legacy.key,
    name: words.charAt(0).toUpperCase() + words.slice(1),
    category: parts.length > 1 ? (parts[0] ?? "classics") : "classics",
    tier: legacy.tier,
    orientation: "PORTRAIT",
    sortOrder: 0,
  };
}

const fileOf = (entry: CatalogEntry): string => `${JSON.stringify(entry, null, 2)}\n`;

/**
 * Step 5: reads every `StationaryTable` item and checks the repository catalog
 * names it with the same key and tier. A missing or different entry is written
 * to `backend/data/stationery/<id>.json` and the step stops, so the catalog
 * commit lands before step 9.
 */
export async function exportCatalog(context: CutoverContext): Promise<StepResult> {
  const items: Record<string, AttributeValue>[] = [];
  let start: Record<string, AttributeValue> | undefined;
  do {
    const page = await context.clients.dynamodb.send(
      new ScanCommand({
        TableName: "StationaryTable",
        ...(start === undefined ? {} : { ExclusiveStartKey: start }),
      }),
    );
    items.push(...(page.Items ?? []));
    start = page.LastEvaluatedKey;
  } while (start !== undefined);
  const changed: string[] = [];
  for (const item of items) {
    const live = legacyEntry(item);
    const path = `${CATALOG}/${live.id}.json`;
    const current = context.readFile(path);
    const entry: CatalogEntry =
      current === undefined
        ? newEntry(live)
        : { ...(JSON.parse(current) as CatalogEntry), key: live.key, tier: live.tier };
    if (current !== fileOf(entry)) {
      changed.push(path);
      context.writeFile(path, fileOf(entry));
    }
  }
  if (changed.length > 0) {
    throw new Error(
      `The live catalog differs in ${String(changed.length)} files, now written:\n${changed.join("\n")}\nReview and commit them, then run export-catalog again.`,
    );
  }
  return { items: items.length };
}
