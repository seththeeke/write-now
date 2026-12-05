import { z } from "zod";
import { logger } from "../../logger";
import { createCatalogService } from "../../service/catalog/catalogService";
import { writeCatalog } from "../../service/catalog/catalogWriter";
import { createStationeryStorage } from "../../service/storage";

/** The CloudFormation custom resource event the CDK provider framework passes on. */
export const CatalogEventSchema = z.object({
  RequestType: z.enum(["Create", "Update", "Delete"]),
  PhysicalResourceId: z.string().optional(),
});

export interface CatalogWriterDeps {
  write: () => Promise<number>;
  log: Pick<typeof logger, "info">;
}

/** Writes the catalog on create and update; deleting the resource deletes nothing. */
export function createCatalogEventHandler(deps: CatalogWriterDeps) {
  return async (
    event: unknown,
  ): Promise<{ PhysicalResourceId: string; Data: { written: number } }> => {
    const parsed = CatalogEventSchema.parse(event);
    const id = parsed.PhysicalResourceId ?? "stationery-catalog";
    if (parsed.RequestType === "Delete") return { PhysicalResourceId: id, Data: { written: 0 } };
    const written = await deps.write();
    deps.log.info("stationery catalog written", { written });
    return { PhysicalResourceId: id, Data: { written } };
  };
}

export const handler = (
  event: unknown,
): ReturnType<ReturnType<typeof createCatalogEventHandler>> => {
  const table = process.env["STATIONERY_TABLE"];
  if (table === undefined || table.length === 0) throw new Error("STATIONERY_TABLE is not set.");
  const dao = createStationeryStorage(table);
  return createCatalogEventHandler({
    write: () => writeCatalog(dao, createCatalogService()),
    log: logger.child({ controller: "stationeryCatalog" }),
  })(event);
};
