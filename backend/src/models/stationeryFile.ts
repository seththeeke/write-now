import { z } from "zod";
import { StationerySchema } from "./api/stationeryCatalog";

/** A stationery data file in `data/stationery/`: the catalog record without its served path. */
export const StationeryFileSchema = z.strictObject(
  StationerySchema.omit({ imagePath: true }).shape,
);
export type StationeryFile = z.infer<typeof StationeryFileSchema>;
