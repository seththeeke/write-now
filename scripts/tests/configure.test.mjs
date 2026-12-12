import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { applyFlags, followUps, main, parseArgs, syncClaudeSettings } from "../configure.mjs";
import { sink, tempRepo, VALID_CONFIG } from "./helpers.mjs";

describe("parseArgs", () => {
  it("reads flag pairs, repeats remove-package and takes boolean flags", () => {
    assert.deepEqual(parseArgs(["--name", "Acme", "--remove-package", "a", "--remove-package", "b", "--show"]), {
      name: "Acme",
      "remove-package": ["a", "b"],
      show: true,
    });
  });

  it("rejects a bare argument and a missing value", () => {
    assert.throws(() => parseArgs(["acme"]), /Unexpected argument/);
    assert.throws(() => parseArgs(["--name"]), /needs a value/);
    assert.throws(() => parseArgs(["--name", "--slug"]), /needs a value/);
  });
});

describe("applyFlags", () => {
  it("sets every field", () => {
    const next = applyFlags(VALID_CONFIG, {
      name: "Widget",
      slug: "widget",
      profile: "widget",
      region: "us-west-2",
      "agent-profile": "widget-read-only",
      domain: "widget.com",
      "hosted-zone-id": "Z0123456789ABC",
      "alert-email": "ops@widget.com",
      repo: "me/widget",
      branch: "trunk",
      "trigger-on-push": "false",
      budget: "40",
      "remove-package": ["mobile-app"],
      show: true,
    });
    assert.equal(next.projectName, "Widget");
    assert.equal(next.projectSlug, "widget");
    assert.deepEqual(next.aws, { profile: "widget", region: "us-west-2", agentProfile: "widget-read-only" });
    assert.equal(applyFlags(next, { "agent-profile": "none" }).aws.agentProfile, null);
    assert.deepEqual(next.domain, { name: "widget.com", hostedZoneId: "Z0123456789ABC" });
    assert.equal(next.alertEmail, "ops@widget.com");
    assert.deepEqual(next.github, { repository: "me/widget", branch: "trunk" });
    assert.equal(next.pipeline.triggerOnPush, false);
    assert.equal(next.budget.monthlyUsd, 40);
    assert.deepEqual(next.packages, ["backend", "web-app", "cdk"]);
  });

  it("clears the domain and its zone with none", () => {
    const withDomain = { ...VALID_CONFIG, domain: { name: "a.com", hostedZoneId: "Z0123456789ABC" } };
    assert.deepEqual(applyFlags(withDomain, { domain: "none" }).domain, { name: null, hostedZoneId: null });
    assert.equal(applyFlags(withDomain, { "alert-email": "null", repo: "" }).alertEmail, null);
  });

  it("rejects unknown flags, bad booleans, unknown packages and invalid results", () => {
    assert.throws(() => applyFlags(VALID_CONFIG, { colour: "red" }), /Unknown flag --colour/);
    assert.throws(() => applyFlags(VALID_CONFIG, { "trigger-on-push": "yes" }), /true or false/);
    assert.throws(() => applyFlags(VALID_CONFIG, { "remove-package": ["android"] }), /Not a configured package: android/);
    assert.throws(() => applyFlags(VALID_CONFIG, { name: "lowercase" }), /leaves the config invalid/);
  });
});

describe("syncClaudeSettings and followUps", () => {
  it("writes the profile and region into the session env", () => {
    const settings = syncClaudeSettings({ env: { OTHER: "1" }, hooks: {} }, VALID_CONFIG);
    assert.deepEqual(settings.env, { OTHER: "1", AWS_PROFILE: "acme", AWS_REGION: "us-east-1", AWS_DEFAULT_REGION: "us-east-1" });
    assert.deepEqual(settings.hooks, {});
  });

  it("lists deletions, a missing zone and a profile check", () => {
    const after = { ...VALID_CONFIG, packages: ["backend"], aws: { ...VALID_CONFIG.aws, profile: "new" }, domain: { name: "a.com", hostedZoneId: null } };
    const notes = followUps(VALID_CONFIG, after);
    assert.equal(notes.length, 5);
    assert.ok(notes[0].includes("git rm -r web-app"));
    assert.ok(notes.some((note) => note.includes("--hosted-zone-id")));
    assert.ok(notes.some((note) => note.includes("--profile new")));
    assert.deepEqual(followUps(VALID_CONFIG, VALID_CONFIG), []);
  });
});

describe("main", () => {
  it("prints usage and the current config", () => {
    const root = tempRepo();
    const out = sink();
    assert.equal(main(["--help"], root, out), 0);
    assert.match(out.text(), /Usage: npm run configure/);
    const shown = sink();
    assert.equal(main([], root, shown), 0);
    assert.equal(JSON.parse(shown.text()).projectName, "Acme");
  });

  it("writes the config and syncs Claude settings", () => {
    const root = tempRepo({ ".claude/settings.json": { env: {} } });
    const out = sink();
    assert.equal(main(["--profile", "widget"], root, out), 0);
    assert.equal(JSON.parse(readFileSync(join(root, "blueprint.config.json"), "utf8")).aws.profile, "widget");
    assert.equal(JSON.parse(readFileSync(join(root, ".claude", "settings.json"), "utf8")).env.AWS_PROFILE, "widget");
    assert.match(out.text(), /Next: Check the profile works/);
  });

  it("rewrites the old profile in command files only", () => {
    const root = tempRepo({
      "cdk/package.json": { scripts: { synth: "cdk synth --profile acme", diff: "cdk diff --profile=acme", other: "aws s3 ls --profile acme-dev" } },
      "docs/a.md": "--profile acme",
    });
    const out = sink();
    main(["--profile", "widget"], root, out);
    const scripts = JSON.parse(readFileSync(join(root, "cdk", "package.json"), "utf8")).scripts;
    assert.deepEqual(scripts, { synth: "cdk synth --profile widget", diff: "cdk diff --profile=widget", other: "aws s3 ls --profile acme-dev" });
    assert.equal(readFileSync(join(root, "docs", "a.md"), "utf8"), "--profile acme");
    assert.match(out.text(), /Updated the profile in cdk\/package\.json/);
  });

  it("writes the config when no Claude settings exist", () => {
    const root = tempRepo();
    assert.equal(main(["--name", "Widget"], root, sink()), 0);
    assert.equal(JSON.parse(readFileSync(join(root, "blueprint.config.json"), "utf8")).projectName, "Widget");
  });
});
