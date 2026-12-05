import type { StationeryDao } from "./stationeryDao";

/** `StationeryDao` in memory; state lives on the instance. */
export function createInMemoryStationeryDao(
  seed: Record<string, Record<string, unknown>> = {},
): StationeryDao {
  const items = new Map(Object.entries(structuredClone(seed)));
  return {
    upsert(record) {
      items.set(record.id, { ...items.get(record.id), ...structuredClone(record) });
      return Promise.resolve();
    },
    get: (id) => Promise.resolve(structuredClone(items.get(id))),
  };
}
