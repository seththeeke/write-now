import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decide, main, parseArgs, pickExecution, summarize } from "../watch-pipeline.mjs";
import { sink, tempRepo } from "./helpers.mjs";

const stage = (stageName, status, pipelineExecutionId = "e1") => ({ stageName, latestExecution: { status, pipelineExecutionId } });

describe("parseArgs", () => {
  it("reads options with defaults", () => {
    assert.deepEqual(parseArgs([]), { until: null, interval: 30, timeout: 60, execution: null });
    assert.deepEqual(parseArgs(["--until", "Test", "--interval", "5", "--timeout", "10"]), { until: "Test", interval: 5, timeout: 10, execution: null });
    assert.equal(parseArgs(["--execution", "run-1"]).execution, "run-1");
  });

  it("rejects a missing value and unknown options", () => {
    assert.throws(() => parseArgs(["--until"]), /needs a value/);
    assert.throws(() => parseArgs(["--stage", "x"]), /Unknown option/);
  });
});

describe("pickExecution", () => {
  it("prefers the in-progress execution", () => {
    assert.equal(pickExecution([{ pipelineExecutionId: "a", status: "Succeeded" }, { pipelineExecutionId: "b", status: "InProgress" }]), "b");
    assert.equal(pickExecution([{ pipelineExecutionId: "a", status: "Failed" }]), "a");
    assert.equal(pickExecution([]), null);
  });
});

describe("summarize and decide", () => {
  it("marks this execution's stages", () => {
    const summary = summarize({ stageStates: [stage("Source", "Succeeded"), stage("Build", "Failed"), stage("Test", "Succeeded", "old"), { stageName: "Prod" }] }, "e1");
    assert.equal(summary.line, "Source=Succeeded* Build=Failed* Test=Succeeded Prod=Unknown");
    assert.deepEqual(summary.failed, ["Build"]);
    assert.deepEqual(summary.succeeded, ["Source"]);
    assert.deepEqual(summarize({}, "e1"), { line: "", failed: [], succeeded: [] });
  });

  it("decides from stages and the execution status", () => {
    const quiet = { failed: [], succeeded: ["Test"] };
    assert.equal(decide({ failed: ["Build"], succeeded: [] }, null, "InProgress"), "failure");
    assert.equal(decide({ failed: [], succeeded: [] }, null, "Stopped"), "failure");
    assert.equal(decide(quiet, "Test", "InProgress"), "success");
    assert.equal(decide(quiet, "Prod", "InProgress"), "continue");
    assert.equal(decide(quiet, null, "Succeeded"), "success");
  });
});

describe("main", () => {
  function fakeAws(states, status = "InProgress", summaries = [{ pipelineExecutionId: "e1", status: "InProgress" }]) {
    let poll = 0;
    const calls = [];
    const aws = (args, profile) => {
      calls.push([args[1], profile]);
      if (args[1] === "list-pipeline-executions") return { pipelineExecutionSummaries: summaries };
      if (args[1] === "get-pipeline-state") return states[Math.min(poll++, states.length - 1)];
      return { pipelineExecution: { status } };
    };
    return { aws, calls };
  }
  const clock = () => {
    let t = 0;
    return () => new Date((t += 1000));
  };

  it("succeeds when the target stage succeeds, using the project profile", async () => {
    const { aws, calls } = fakeAws([{ stageStates: [stage("Test", "InProgress")] }, { stageStates: [stage("Test", "Succeeded")] }]);
    const out = sink();
    const code = await main(["--until", "Test"], { root: tempRepo(), out, aws, now: clock(), sleep: async () => {} });
    assert.equal(code, 0);
    assert.ok(calls.every(([, profile]) => profile === "acme"));
    assert.match(out.text(), /Pipeline reached its target/);
  });

  it("fails on a failed stage or execution", async () => {
    const failing = fakeAws([{ stageStates: [stage("Build", "Failed")] }]);
    const out = sink();
    assert.equal(await main([], { root: tempRepo(), out, aws: failing.aws, now: clock(), sleep: async () => {} }), 1);
    assert.match(out.text(), /failed at: Build/);
    const stopped = fakeAws([{ stageStates: [] }], "Stopped");
    const stoppedOut = sink();
    assert.equal(await main([], { root: tempRepo(), out: stoppedOut, aws: stopped.aws, now: clock(), sleep: async () => {} }), 1);
    assert.match(stoppedOut.text(), /failed at: Stopped/);
  });

  it("reports no executions and times out", async () => {
    const none = fakeAws([], "InProgress", []);
    assert.equal(await main([], { root: tempRepo(), out: sink(), aws: none.aws }), 1);
    const slow = fakeAws([{ stageStates: [stage("Build", "InProgress")] }], undefined);
    const out = sink();
    const code = await main(["--timeout", "0.05"], { root: tempRepo(), out, aws: (args, profile) => (args[1] === "get-pipeline-execution" ? {} : slow.aws(args, profile)), now: clock(), sleep: async () => {} });
    assert.equal(code, 1);
    assert.match(out.text(), /Timed out/);
  });
});
