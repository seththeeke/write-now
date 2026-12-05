/**
 * A `StationaryTable` item as the catalog writer keeps it (docs/specs/03-backend.md
 * section 2.4 rule 2): the legacy `stationaryKey` and `membershipTier`, and the
 * catalog fields.
 */
export interface StationeryRecord {
  id: string;
  stationaryKey: string;
  membershipTier: "FREE" | "PREMIUM";
  name: string;
  category: string;
  tier: "FREE" | "PREMIUM";
  orientation: "PORTRAIT" | "LANDSCAPE";
  sortOrder: number;
  catalogVersion: string;
}

export interface StationeryDao {
  /** Writes the named attributes, creating the item when absent; never deletes. */
  upsert(record: StationeryRecord): Promise<void>;
  get(id: string): Promise<Record<string, unknown> | undefined>;
}
