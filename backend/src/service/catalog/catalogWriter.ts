import type { StationeryDao } from "../../dao/stationery/stationeryDao";
import type { CatalogService } from "./catalogService";

/**
 * Writes every design to the stage's stationery table with the catalog version
 * (docs/specs/03-backend.md section 2.4 rule 2), for legacy readers; requests
 * read the bundled catalog instead. It upserts and never deletes.
 */
export async function writeCatalog(dao: StationeryDao, catalog: CatalogService): Promise<number> {
  const version = catalog.version();
  for (const file of catalog.files()) {
    await dao.upsert({
      id: file.id,
      stationaryKey: file.key,
      membershipTier: file.tier,
      name: file.name,
      category: file.category,
      tier: file.tier,
      orientation: file.orientation,
      sortOrder: file.sortOrder,
      catalogVersion: version,
    });
  }
  return catalog.files().length;
}
