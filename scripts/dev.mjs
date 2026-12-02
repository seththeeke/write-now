#!/usr/bin/env node
/*
 * `npm run dev [-- --preset <name>] [-- --dry-run]` starts the local stack
 * (docs/standards/local-development.md section 4): it stops any local
 * process of this checkout still running, then starts the backend local
 * server and the web app's dev server with prefixed output, and stops both
 * on Ctrl-C or when either exits.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig, ROOT } from "./lib/config.mjs";

/** The local server, the web dev server and the web preview server. */
export const PORTS = { api: 4000, web: 5173, preview: 4173 };

/** Processes the launcher starts: package, npm script, output prefix. */
export const SERVERS = [
  { name: "api", directory: "backend", script: "dev:server" },
  { name: "web", directory: "web-app", script: "dev" },
];

export const PRESETS = ["local", "local-aws", "local-aws-auth", "ci"];

/** Command lines that are local stack processes when they also name this checkout. */
const LOCAL_COMMAND = /(src\/local\/start\.ts|dev:server|\bvite\b)/;

/**
 * The processes to stop, from `ps -axo pid=,command=` lines: local server and
 * Vite processes naming this checkout, plus anything listening on a local
 * stack port whose working directory is inside it.
 */
export function selectProcesses({ psLines, root, portPids = [], cwdOf = () => null, self }) {
  const inRepo = (path) => path === root || path.startsWith(`${root}/`);
  const chosen = new Set();
  for (const line of psLines) {
    const match = /^\s*(\d+)\s+(.*)$/.exec(line);
    if (match === null) continue;
    const pid = Number(match[1]);
    if (pid !== self && match[2].includes(`${root}/`) && LOCAL_COMMAND.test(match[2])) chosen.add(pid);
  }
  for (const pid of portPids) {
    const cwd = cwdOf(pid);
    if (pid !== self && cwd !== null && inRepo(cwd)) chosen.add(pid);
  }
  return [...chosen].sort((a, b) => a - b);
}

/**
 * The servers' environment. `--preset <name>` sets APP_PRESET; presets that
 * reach AWS also set the project's profile, whose credentials stay in the
 * developer's ~/.aws.
 */
export function serverEnv(argv, env, config) {
  const at = argv.indexOf("--preset");
  if (at === -1) return { ...env };
  const preset = argv[at + 1];
  if (!PRESETS.includes(preset)) throw new Error(`Unknown preset '${String(preset)}'. Presets: ${PRESETS.join(", ")}.`);
  const aws = preset.startsWith("local-aws") ? { AWS_PROFILE: config.aws.profile, AWS_REGION: config.aws.region } : {};
  return { ...env, APP_PRESET: preset, ...aws };
}

/** The servers that can start: their package exists and defines the script. */
export function startable(root, read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : null)) {
  return SERVERS.filter(({ directory, script }) => {
    const text = read(join(root, directory, "package.json"));
    return text !== null && typeof (JSON.parse(text).scripts ?? {})[script] === "string";
  });
}

/* node:coverage disable */
const quiet = (command, args) => {
  try {
    return execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
};

function findRunning(root) {
  const portPids = Object.values(PORTS).flatMap((port) =>
    quiet("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"]).split("\n").filter(Boolean).map(Number),
  );
  const cwdOf = (pid) => {
    const line = quiet("lsof", ["-a", "-p", String(pid), "-d", "cwd", "-Fn"]).split("\n").find((l) => l.startsWith("n"));
    return line === undefined ? null : line.slice(1);
  };
  return selectProcesses({ psLines: quiet("ps", ["-axo", "pid=,command="]).split("\n"), root, portPids, cwdOf, self: process.pid });
}

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

async function stop(pids) {
  for (const pid of pids) {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      /* Already gone. */
    }
  }
  for (let waited = 0; waited < 3000 && pids.some(alive); waited += 100) await new Promise((resolve) => setTimeout(resolve, 100));
  for (const pid of pids.filter(alive)) process.kill(pid, "SIGKILL");
}

function start({ name, directory, script }, env) {
  const args = script === "dev" ? ["run", "dev", "--", "--force"] : ["run", script];
  const child = spawn("npm", args, { cwd: join(ROOT, directory), stdio: ["ignore", "pipe", "pipe"], env });
  for (const [stream, out] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    let buffer = "";
    stream.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) out.write(`[${name}] ${line}\n`);
    });
  }
  return child;
}

async function main() {
  const config = loadConfig();
  const running = findRunning(ROOT);
  if (process.argv.includes("--dry-run")) {
    process.stdout.write(`Would stop: ${running.length === 0 ? "nothing" : running.join(", ")}\n`);
    return;
  }
  if (running.length > 0) {
    process.stdout.write(`Stopping local processes: ${running.join(", ")}\n`);
    await stop(running);
  }
  const servers = startable(ROOT);
  if (servers.length === 0) {
    process.stdout.write("Nothing to start yet: backend/ needs a dev:server script and web-app/ a dev script (docs/playbooks/walking-skeleton.md).\n");
    return;
  }
  const env = serverEnv(process.argv, process.env, config);
  const children = servers.map((server) => start(server, env));
  process.stdout.write(`${config.projectName} local stack (${env.APP_PRESET ?? "local"}): web http://localhost:${PORTS.web}, API http://localhost:${PORTS.api}\n`);
  let stopping = false;
  const shutdown = (code) => {
    if (stopping) return;
    stopping = true;
    for (const child of children) child.kill("SIGTERM");
    setTimeout(() => process.exit(code), 500);
  };
  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
  for (const child of children) {
    child.on("exit", (code) => {
      if (!stopping) {
        process.stderr.write(`A server exited (code ${String(code)}); stopping the rest.\n`);
        shutdown(code ?? 1);
      }
    });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
/* node:coverage enable */
