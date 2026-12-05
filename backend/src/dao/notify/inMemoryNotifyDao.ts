import type { NotifyDao } from "./notifyDao";

export function createInMemoryNotifyDao(): NotifyDao & { reset(): void; claims(): string[] } {
  const claimed = new Set<string>();
  const key = (eventId: string, channel: string, target: string): string =>
    `${eventId}/${channel}#${target}`;
  return {
    claim: (eventId, channel, target) => {
      const id = key(eventId, channel, target);
      if (claimed.has(id)) return Promise.resolve(false);
      claimed.add(id);
      return Promise.resolve(true);
    },
    release: (eventId, channel, target) => {
      claimed.delete(key(eventId, channel, target));
      return Promise.resolve();
    },
    claims: () => [...claimed],
    reset: () => {
      claimed.clear();
    },
  };
}
