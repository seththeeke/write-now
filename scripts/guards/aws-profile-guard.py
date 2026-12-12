#!/usr/bin/env python3
"""
Shell command guard: every AWS CLI, CDK or SAM call made from this project
uses the project's AWS profile from blueprint.config.json, and nothing falls
back to the default profile or another project's profile
(docs/standards/aws.md section 3).

Wired as a Claude Code PreToolUse hook (.claude/settings.json) and a Cursor
beforeShellExecution hook (.cursor/hooks.json, run with --cursor), and run by
scripts/check-aws-profile.mjs over every npm script, shell script and Makefile.

Claude Code mode: reads {"tool_input": {"command": ...}} on stdin; exit 2
blocks with the reason on stderr, exit 0 allows.
Cursor mode: reads {"command": ...} on stdin; prints {"permission": ...}.
Agent mode (--agent, the Claude Code hook): when aws.agentProfile is set,
every `aws` invocation carries `--profile <agent profile>` instead, so an
agent reads the account through that profile only; `cdk` and `sam` keep the
project profile.

Rules:
1. Any `--profile <name>` must be the project profile.
2. Any AWS_PROFILE / AWS_DEFAULT_PROFILE assignment must be the project
   profile, and neither may be unset.
3. Inline credentials (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY,
   AWS_SESSION_TOKEN) and redirected credential or config files are blocked.
4. Every `aws`, `cdk` or `sam` invocation (direct, through npx, npm exec,
   pnpm dlx or node_modules/.bin) carries `--profile <project profile>` in
   the same command segment.

Exceptions: `npm run configure -- --profile <new>` (and `node
scripts/configure.mjs`) may name a new profile, since that is how the
project profile changes; it runs no AWS tool. A command whose AWS_ENDPOINT_URL or --endpoint-url points at
127.0.0.1 or localhost (a local emulator such as DynamoDB Local) may unset
the profile and pass dummy credentials, but still may not name another
profile.
"""

import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AWS_TOOLS = {"aws", "cdk", "sam"}
WRAPPERS = {"sudo", "env", "time", "command", "exec", "nohup"}
SEGMENT_SPLIT = re.compile(r"\|\||&&|;|\||\n|\$\(|`|\(|\)")
# A profile name or variable value ends at whitespace, a quote or a shell separator.
VALUE_CHAR = r"[^\s'\";&|()`]"
ASSIGNMENT = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*=")
WORD_START = r"(?:^|(?<=[\s;&|(]))"
CONFIGURE = re.compile(r"^\s*(npm\s+run(\s+--silent)?\s+configure\s|node\s+(\./)?scripts/configure\.mjs\s)")
LOCAL_ENDPOINT = re.compile(
    r"(AWS_ENDPOINT_URL[A-Z_]*=|--endpoint-url[= ])['\"]?https?://(127\.0\.0\.1|localhost)(:\d+)?",
)


class Denied(Exception):
    pass


def load_aws_config() -> dict:
    with open(os.path.join(ROOT, "blueprint.config.json"), encoding="utf-8") as handle:
        return json.load(handle)["aws"]


def required_profile(tool: str, profile: str, agent_profile: str | None) -> str:
    """The profile a tool invocation must pass."""
    return agent_profile if tool == "aws" and agent_profile else profile


def strip_quotes(value: str) -> str:
    return value.strip().strip("'\"")


def check_profile_flags(cmd: str, allowed: set[str]) -> None:
    for segment in SEGMENT_SPLIT.split(cmd):
        # `npm run configure -- --profile <new>` is how the project profile changes; it calls no AWS tool.
        if CONFIGURE.search(segment) and invoked_tool(segment) is None:
            continue
        for match in re.finditer(r"--profile(?:=|\s+)['\"]?(" + VALUE_CHAR + "+)", segment):
            value = match.group(1)
            if value not in allowed:
                raise Denied(f"'--profile {value}' is not allowed.")


def check_profile_env(cmd: str, allowed: set[str], local: bool) -> None:
    for match in re.finditer(WORD_START + r"(AWS_PROFILE|AWS_DEFAULT_PROFILE)=['\"]?(" + VALUE_CHAR + "*)", cmd):
        value = match.group(2)
        if value not in allowed:
            raise Denied(f"'{match.group(1)}={value}' is not allowed.")
    unsets = re.search(
        r"\bunset\b[^;&|\n]*\bAWS_(DEFAULT_)?PROFILE\b|\benv\b[^;&|\n]*-u\s*AWS_(DEFAULT_)?PROFILE\b", cmd
    )
    if unsets and not local:
        raise Denied("unsetting AWS_PROFILE falls back to the default profile.")


def check_credentials(cmd: str, local: bool) -> None:
    if re.search(WORD_START + r"(AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|AWS_SESSION_TOKEN)=", cmd) and not local:
        raise Denied("inline AWS credentials are not allowed.")
    if re.search(WORD_START + r"(AWS_SHARED_CREDENTIALS_FILE|AWS_CONFIG_FILE)=", cmd) and not local:
        raise Denied("redirecting the AWS credential or config file is not allowed.")


def invoked_tool(segment: str) -> str | None:
    """The AWS tool a command segment runs, if any."""
    words = segment.strip().split()
    index = 0
    while index < len(words):
        word = strip_quotes(words[index])
        if ASSIGNMENT.match(word) or word in WRAPPERS or word.startswith("-"):
            index += 1
            continue
        if word in {"npx", "pnpx"}:
            index += 1
            continue
        if word in {"npm", "pnpm", "yarn"} and index + 1 < len(words) and words[index + 1] in {"exec", "dlx", "x"}:
            index += 2
            continue
        base = os.path.basename(word)
        if base == "aws-cdk":
            return "cdk"
        return base if base in AWS_TOOLS else None
    return None


def check_invocations(cmd: str, profile: str, agent_profile: str | None, local: bool) -> None:
    for segment in SEGMENT_SPLIT.split(cmd):
        tool = invoked_tool(segment)
        if tool is None or local:
            continue
        words = segment.split()
        if any(word in {"--version", "--help", "-h", "help"} for word in words):
            continue
        required = required_profile(tool, profile, agent_profile)
        if re.search(rf"--profile(?:=|\s+)['\"]?{re.escape(required)}(?![A-Za-z0-9_.-])", segment):
            continue
        raise Denied(f"'{segment.strip()}' does not pass '--profile {required}'.")


def check(cmd: str, profile: str, agent_profile: str | None = None) -> None:
    """Raises Denied when the command breaks a rule."""
    local = bool(LOCAL_ENDPOINT.search(cmd))
    allowed = {profile, agent_profile} - {None}
    check_profile_flags(cmd, allowed)
    check_profile_env(cmd, allowed, local)
    check_credentials(cmd, local)
    check_invocations(cmd, profile, agent_profile, local)


def main() -> None:
    cursor = "--cursor" in sys.argv[1:]
    agent = "--agent" in sys.argv[1:]
    try:
        payload = json.load(sys.stdin)
    except (json.JSONDecodeError, ValueError):
        payload = {}
    cmd = payload.get("command") if cursor else (payload.get("tool_input") or {}).get("command")
    aws = load_aws_config()
    profile = aws["profile"]
    agent_profile = aws.get("agentProfile") if agent else None
    reason = None
    if isinstance(cmd, str) and cmd.strip():
        try:
            check(cmd, profile, agent_profile)
        except Denied as denied:
            usage = (
                f"aws commands use '--profile {agent_profile}'; cdk and sam use '--profile {profile}'"
                if agent_profile
                else f"This project uses only the '{profile}' AWS profile. Add '--profile {profile}'"
            )
            reason = f"aws-profile-guard: {denied} {usage} (docs/standards/aws.md section 3)."
    if cursor:
        if reason is None:
            print(json.dumps({"permission": "allow"}))
        else:
            print(json.dumps({"permission": "deny", "userMessage": reason, "agentMessage": reason}))
        sys.exit(0)
    if reason is not None:
        sys.stderr.write(reason + "\n")
        sys.exit(2)
    sys.exit(0)


if __name__ == "__main__":
    main()
