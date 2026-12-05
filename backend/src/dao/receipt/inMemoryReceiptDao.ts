import type { ReceiptDao } from "./receiptDao";

export function createInMemoryReceiptDao(): ReceiptDao & { reset(): void } {
  const reads = new Map<string, Map<string, number>>();
  return {
    record(letterId, accountId, readAt) {
      const letter = reads.get(letterId) ?? new Map<string, number>();
      reads.set(letterId, letter);
      if (letter.has(accountId)) return Promise.resolve(false);
      letter.set(accountId, readAt);
      return Promise.resolve(true);
    },
    firstRead(letterId) {
      const times = [...(reads.get(letterId)?.values() ?? [])];
      return Promise.resolve(times.length === 0 ? undefined : Math.min(...times));
    },
    deleteAll(letterId) {
      reads.delete(letterId);
      return Promise.resolve();
    },
    reset: () => {
      reads.clear();
    },
  };
}
