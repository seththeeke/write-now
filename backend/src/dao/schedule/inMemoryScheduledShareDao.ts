import type { ScheduledShareItem } from "../../models/scheduledShareItem";
import type { ScheduledShareDao } from "./scheduledShareDao";

export function createInMemoryScheduledShareDao(): ScheduledShareDao & { reset(): void } {
  const items = new Map<string, ScheduledShareItem>();
  return {
    get: (letterId) => Promise.resolve(structuredClone(items.get(letterId))),
    put: (item) => {
      items.set(item.id, structuredClone(item));
      return Promise.resolve();
    },
    delete: (letterId) => {
      items.delete(letterId);
      return Promise.resolve();
    },
    listByAccount: (accountId) =>
      Promise.resolve(
        [...items.values()]
          .filter((item) => item.accountId === accountId)
          .map((item) => structuredClone(item)),
      ),
    reset: () => {
      items.clear();
    },
  };
}
