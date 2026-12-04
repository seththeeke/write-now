import type { PublicStatsResponse, Stationery } from "../src/models/marketing";

/** A small stationery catalog for memory mode, on real stationery keys. */
const item = (
  id: string,
  key: string,
  name: string,
  category: string,
  sortOrder: number,
  tier: Stationery["tier"] = "FREE",
): Stationery => ({
  id,
  key,
  name,
  category,
  tier,
  orientation: "PORTRAIT",
  sortOrder,
  imagePath: `/stationery/${key}`,
});

export const memoryStationery: Stationery[] = [
  item("m-a", "alphabet/A.png", "Letter A", "alphabet", 1),
  item("m-b", "alphabet/B.png", "Letter B", "alphabet", 2),
  item("m-blue", "spring-2022/basic-blue.png", "Basic blue", "spring-2022", 1),
  item("m-pink", "spring-2022/basic-pink.png", "Basic pink", "spring-2022", 2),
  item(
    "m-green",
    "twig-crest/twig-crest-green.png",
    "Twig crest green",
    "twig-crest",
    1,
    "PREMIUM",
  ),
  item("m-val", "valentines-2022/basic-pink.png", "Valentine pink", "valentines-2022", 1),
];

export const memoryStats: PublicStatsResponse = { lettersWritten: 1280, lettersShared: 940 };
