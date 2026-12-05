import { mkdtempSync, readFileSync } from "node:fs";
import { PassThrough } from "node:stream";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import { beforeEach, describe, expect, it } from "vitest";
import { confirmOrStop, StepRefused, waitFor } from "../../../cutover/context";
import { askTerminal, fileState, liveContext, main, start } from "../../../cutover/cutover";
import { runStep, STEPS } from "../../../cutover/steps";
import { fakeContext, mocks, resetMocks } from "./support";

describe("the cutover runner", () => {
  beforeEach(resetMocks);

  it("lists the thirteen steps in the spec's order", () => {
    expect(STEPS.map(([name]) => name)).toEqual([
      "preflight",
      "backup",
      "indexes",
      "maintenance",
      "export-catalog",
      "retain-policies",
      "delete-legacy-api",
      "import",
      "cutover-flag",
      "delete-legacy-web",
      "domain",
      "migrate-users",
      "verify",
      "notify-users",
    ]);
  });

  it("runs a step once its predecessor completed, records it, and skips it the next time", async () => {
    const context = fakeContext();
    await expect(runStep(context, "backup")).rejects.toThrow("Run preflight first");
    await expect(runStep(context, "nonsense")).rejects.toThrow(/Unknown step nonsense/);
    context.state.record("delete-legacy-web", {});
    context.fetch.mockResolvedValue({ status: 200 });
    expect(await runStep(context, "domain")).toEqual({
      site: "https://writenow.social",
      api: "https://api.writenow.social",
    });
    expect(context.steps.has("domain")).toBe(true);
    expect(await runStep(context, "domain")).toEqual({
      site: "https://writenow.social",
      api: "https://api.writenow.social",
    });
    expect(context.lines).toContain("domain already completed; nothing to do.");
  });

  it("runs read-only steps again even when they completed", async () => {
    const context = fakeContext();
    context.state.record("preflight", { items: {} });
    mocks.dynamodb.on(DescribeTableCommand).rejects(new Error("reads again"));
    await expect(runStep(context, "preflight")).rejects.toThrow("reads again");
  });

  it("main prints usage, runs a step, and reports a failed step", async () => {
    const context = fakeContext();
    expect(await main([], context)).toBe(2);
    expect(context.lines[0]).toMatch(/^Usage: npm run cutover -- <step>/);
    expect(await main(["backup"], context)).toBe(1);
    expect(context.lines).toContain("Run preflight first.");
    context.state.record("delete-legacy-web", {});
    expect(await main(["domain"], context)).toBe(0);
  });

  it("confirms, waits and keeps state between runs", async () => {
    await expect(confirmOrStop(fakeContext({ answer: false }), "x", [])).rejects.toBeInstanceOf(
      StepRefused,
    );
    let checks = 0;
    await waitFor(fakeContext(), "a thing", () => Promise.resolve((checks += 1) === 3));
    expect(checks).toBe(3);
    await expect(
      waitFor(fakeContext(), "never", () => Promise.resolve(false), 2, 1),
    ).rejects.toThrow("Timed out waiting for never");
    const path = join(mkdtempSync(join(tmpdir(), "cutover-")), "state.json");
    const state = fileState(path);
    expect(state.completed("backup")).toBeUndefined();
    state.record("backup", { day: "d" });
    expect(fileState(path).completed("backup")).toMatchObject({ day: "d" });
    expect(readFileSync(path, "utf8")).toContain("completedAt");
  });

  it("builds the live context with the project profile without calling AWS", async () => {
    const root = mkdtempSync(join(tmpdir(), "cutover-root-"));
    const context = liveContext(root);
    expect(context.profile).toBe("writenow");
    expect(context.readFile("missing.txt")).toBeUndefined();
    context.writeFile("note.txt", "hi");
    expect(context.readFile("note.txt")).toBe("hi");
    expect(context.now()).toBeInstanceOf(Date);
    await context.sleep(0);
    await context.run("true", []);
    await expect(context.run("false", [])).rejects.toThrow("false  exited 1");
    context.log("logged");
  });

  it("asks for the typed step name and fetches through the injected functions", async () => {
    const asked: string[] = [];
    const context = liveContext(mkdtempSync(join(tmpdir(), "cutover-io-")), {
      ask: (question) => {
        asked.push(question);
        return Promise.resolve(asked.length === 1 ? " backup " : "no");
      },
      fetchFn: () => Promise.resolve({ status: 204 }),
    });
    expect(await context.confirm("backup", ["Create a backup"])).toBe(true);
    expect(await context.confirm("backup", [])).toBe(false);
    expect(asked[0]).toBe("Type backup to continue: ");
    expect(await context.fetch("https://example.test")).toEqual({ status: 204 });
  });

  it("reads the answer from the terminal and starts with usage when no step is named", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const answer = askTerminal("Type x: ", input, output);
    input.end("x\n");
    expect(await answer).toBe("x");
    expect(await start(["node", "cutover.ts"])).toBe(2);
  });
});
