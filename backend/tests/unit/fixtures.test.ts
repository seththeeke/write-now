import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { API_FIXTURES, fixtureJson } from "../support/apiFixtures";

/* Request bodies and shared pieces, which no response returns on its own. */
const NOT_RESPONSES = new Set([
  "blockRequest",
  "contactRequest",
  "createLetterRequest",
  "createUploadRequest",
  "deleteMeRequest",
  "folderRequest",
  "importLetterRequest",
  "inkPalette",
  "letterContent",
  "migrationReport",
  "reportRequest",
  "scheduleShareRequest",
  "shareLetterRequest",
  "unlockRequest",
  "updateLetterRequest",
  "updateMeRequest",
]);

describe("API fixtures (docs/specs/03-backend.md leg BE-15)", () => {
  it.each(Object.entries(API_FIXTURES))("%s parses with its schema", (_name, fixture) => {
    expect(() => fixture.schema.parse(JSON.parse(fixtureJson(fixture)))).not.toThrow();
  });

  it("covers every response model", () => {
    const models = readdirSync(resolve(import.meta.dirname, "../../src/models/api"))
      .map((file) => file.replace(/\.ts$/, ""))
      .filter((model) => !NOT_RESPONSES.has(model));
    const covered = new Set(Object.values(API_FIXTURES).map((fixture) => fixture.model));
    expect(models.filter((model) => !covered.has(model))).toEqual([]);
  });
});
