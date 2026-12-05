import { MEMORY_FONTS } from "../../../test-data/fonts";
import { memoryStationery, memoryStats } from "../../../test-data/marketing";
import type { ContactRequest, Stationery } from "../../models/marketing";
import type { CatalogService, ContactService } from "../types";

/** Groups items by category in first-seen order, each group in `sortOrder`. */
export function groupByCategory(
  items: readonly Stationery[],
): { category: string; items: Stationery[] }[] {
  const groups = new Map<string, Stationery[]>();
  for (const item of items) groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  return [...groups].map(([category, members]) => ({
    category,
    items: [...members].sort((a, b) => a.sortOrder - b.sortOrder),
  }));
}

export function createMemoryCatalogService(): CatalogService {
  return {
    stationery: () => Promise.resolve({ categories: groupByCategory(memoryStationery) }),
    stats: () => Promise.resolve({ ...memoryStats }),
    fonts: () => Promise.resolve({ fonts: structuredClone(MEMORY_FONTS) }),
  };
}

/** Records sent messages on the instance, for tests and the local prototype. */
export function createMemoryContactService(): ContactService & { sent: ContactRequest[] } {
  const sent: ContactRequest[] = [];
  return {
    sent,
    send: (request) => {
      sent.push(request);
      return Promise.resolve();
    },
  };
}
