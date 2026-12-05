import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { API_FIXTURES, fixtureJson } from "../tests/support/apiFixtures";

/** Writes every API fixture where the mobile app's model tests decode them (mobile-app/README.md section 2 rule 5). */
const target = resolve(
  import.meta.dirname,
  "../../mobile-app/WriteNowKit/Tests/WriteNowModelsTests/Fixtures",
);
mkdirSync(target, { recursive: true });
for (const [name, fixture] of Object.entries(API_FIXTURES)) {
  fixture.schema.parse(fixture.body);
  writeFileSync(join(target, `${name}.json`), fixtureJson(fixture));
}
process.stdout.write(`Wrote ${String(Object.keys(API_FIXTURES).length)} fixtures to ${target}.\n`);
