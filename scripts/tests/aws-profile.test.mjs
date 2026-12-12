import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { checkCommand, commandsIn, GUARD, isCommandFile, main } from "../check-aws-profile.mjs";
import { loadConfig } from "../lib/config.mjs";
import { sink, tempRepo } from "./helpers.mjs";

const PROFILE = loadConfig().aws.profile;

describe("aws-profile-guard (Claude Code mode)", () => {
  const allowed = [
    `aws s3 ls --profile ${PROFILE}`,
    `npx cdk deploy --profile ${PROFILE}`,
    `cd cdk && npx cdk synth --profile=${PROFILE}`,
    "aws --version",
    "npx cdk --help",
    "git status && npm test",
    "AWS_ENDPOINT_URL=http://localhost:8000 AWS_ACCESS_KEY_ID=x aws dynamodb list-tables",
    `echo '{"command":"aws s3 ls --profile ${PROFILE}"}' | python3 guard.py`,
    `bash -c "aws s3 ls --profile ${PROFILE}"`,
    `AWS_PROFILE='${PROFILE}' npm run synth`,
    "npm run configure -- --profile acme --region us-east-1",
    "node scripts/configure.mjs --profile acme && npm run check",
    "",
  ];
  const denied = [
    ["aws s3 ls", "does not pass"],
    [`aws s3 ls --profile other`, "'--profile other' is not allowed"],
    [`AWS_PROFILE=other npm run deploy`, "'AWS_PROFILE=other' is not allowed"],
    [`unset AWS_PROFILE; ls`, "falls back to the default profile"],
    [`AWS_ACCESS_KEY_ID=abc aws s3 ls --profile ${PROFILE}`, "inline AWS credentials"],
    [`AWS_CONFIG_FILE=/tmp/x aws s3 ls --profile ${PROFILE}`, "redirecting"],
    ["npm exec cdk deploy", "does not pass"],
    ["sudo env FOO=1 node_modules/.bin/cdk deploy", "does not pass"],
    ["npx aws-cdk deploy", "does not pass"],
    [`aws s3 ls --profile ${PROFILE}-admin`, `'--profile ${PROFILE}-admin' is not allowed`],
    [`AWS_PROFILE= aws s3 ls`, "'AWS_PROFILE=' is not allowed"],
    [`bash -c "aws s3 ls --profile other"`, "'--profile other' is not allowed"],
    ["npm run configure -- --profile acme && aws s3 ls --profile acme", "'--profile acme' is not allowed"],
    ["npm run deploy -- --profile other", "'--profile other' is not allowed"],
  ];

  for (const command of allowed) {
    it(`allows: ${command || "(empty)"}`, () => {
      assert.equal(checkCommand(command), null);
    });
  }

  for (const [command, reason] of denied) {
    it(`blocks: ${command}`, () => {
      const problem = checkCommand(command);
      assert.ok(problem?.includes(reason), problem ?? "allowed");
    });
  }

  it("allows a payload that is not JSON", () => {
    assert.equal(spawnSync("python3", [GUARD], { input: "not json", encoding: "utf8" }).status, 0);
  });

  it("reports a guard failure without stderr by its status", () => {
    assert.equal(checkCommand("x", () => ({ status: 3, stderr: "" })), "guard exited with status 3");
  });
});

describe("aws-profile-guard (agent mode)", () => {
  const AGENT_PROFILE = loadConfig().aws.agentProfile;
  const agent = (command) => {
    const result = spawnSync("python3", [GUARD, "--agent"], { input: JSON.stringify({ tool_input: { command } }), encoding: "utf8" });
    return result.status === 0 ? null : result.stderr;
  };

  it("has an agent profile configured", () => {
    assert.ok(AGENT_PROFILE);
  });

  it("allows aws with the agent profile and cdk with the project profile", () => {
    assert.equal(agent(`aws s3 ls --profile ${AGENT_PROFILE}`), null);
    assert.equal(agent(`aws logs tail /x --profile=${AGENT_PROFILE} | head`), null);
    assert.equal(agent(`npx cdk diff --profile ${PROFILE}`), null);
    assert.equal(agent("aws --version"), null);
  });

  it("blocks aws without the agent profile", () => {
    assert.match(agent("aws s3 ls"), new RegExp(`does not pass '--profile ${AGENT_PROFILE}'`));
    assert.match(agent(`aws s3 ls --profile ${PROFILE}`), new RegExp(`does not pass '--profile ${AGENT_PROFILE}'`));
    assert.match(agent("aws s3 ls --profile other"), /'--profile other' is not allowed/);
  });

  it("keeps cdk and sam on the project profile", () => {
    assert.match(agent(`npx cdk deploy --profile ${AGENT_PROFILE}`), new RegExp(`does not pass '--profile ${PROFILE}'`));
  });

  it("blocks the agent profile outside agent mode", () => {
    assert.match(checkCommand(`aws s3 ls --profile ${AGENT_PROFILE}`), /is not allowed/);
  });
});

describe("aws-profile-guard (Cursor mode)", () => {
  const cursor = (command) => JSON.parse(spawnSync("python3", [GUARD, "--cursor"], { input: JSON.stringify({ command }), encoding: "utf8" }).stdout);

  it("answers allow and deny as JSON", () => {
    assert.deepEqual(cursor(`aws s3 ls --profile ${PROFILE}`), { permission: "allow" });
    const answer = cursor("aws s3 ls");
    assert.equal(answer.permission, "deny");
    assert.match(answer.agentMessage, /does not pass/);
  });
});

describe("check-aws-profile", () => {
  it("finds command files", () => {
    for (const path of ["package.json", "cdk/package.json", "mobile-app/Makefile", "scripts/x.sh", ".githooks/pre-commit"]) {
      assert.equal(isCommandFile(path), true, path);
    }
    assert.equal(isCommandFile("docs/a.md"), false);
  });

  it("reads npm scripts and non-comment lines", () => {
    assert.deepEqual(commandsIn("package.json", JSON.stringify({ scripts: { a: "x" } })), [{ where: "package.json scripts.a", command: "x" }]);
    assert.deepEqual(commandsIn("package.json", "{}"), []);
    assert.deepEqual(commandsIn("a.sh", "# note\n\n  aws s3 ls\n"), [{ where: "a.sh:3", command: "aws s3 ls" }]);
  });

  it("passes clean scripts and fails a script without the profile", () => {
    const clean = tempRepo({ "package.json": { scripts: { synth: `cdk synth --profile ${PROFILE}` } } });
    assert.equal(main(clean, sink(), sink()), 0);
    const dirty = tempRepo({ "cdk/deploy.sh": "cdk deploy\n" });
    const err = sink();
    assert.equal(main(dirty, sink(), err), 1);
    assert.match(err.text(), /cdk\/deploy\.sh:1/);
  });
});
