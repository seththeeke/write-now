#!/usr/bin/env python3
"""
Coverage gate for the mobile app's Swift package (mobile-app/README.md).
Reads the llvm-cov JSON export that `swift test --enable-code-coverage`
writes (its path comes from `swift test --show-codecov-path`) and fails when
any module under Sources/ is below the minimum line coverage.

Usage: check-swift-coverage.py <codecov.json> [--min 90] [--module Name=95 ...]

A module may be held to a higher bar with --module; none may go below --min.
"""

import collections
import json
import sys


def parse_args(argv: list[str]) -> tuple[str, float, dict[str, float]]:
    if not argv:
        raise ValueError("Usage: check-swift-coverage.py <codecov.json> [--min 90] [--module Name=95 ...]")
    path, minimum, modules = argv[0], 90.0, {}
    rest = argv[1:]
    index = 0
    while index < len(rest):
        flag = rest[index]
        value = rest[index + 1] if index + 1 < len(rest) else None
        if value is None:
            raise ValueError(f"{flag} needs a value.")
        if flag == "--min":
            minimum = float(value)
        elif flag == "--module":
            name, _, threshold = value.partition("=")
            modules[name] = float(threshold)
        else:
            raise ValueError(f"Unknown option {flag}.")
        index += 2
    for name, threshold in modules.items():
        if threshold < minimum:
            raise ValueError(f"--module {name}={threshold} is below --min {minimum}.")
    return path, minimum, modules


def module_totals(data: dict) -> dict[str, list[int]]:
    totals: dict[str, list[int]] = collections.defaultdict(lambda: [0, 0])
    for entry in data["data"][0]["files"]:
        name = entry["filename"]
        if "/Sources/" not in name:
            continue
        module = name.split("/Sources/", 1)[1].split("/", 1)[0]
        lines = entry["summary"]["lines"]
        totals[module][0] += lines["covered"]
        totals[module][1] += lines["count"]
    return totals


def main(argv: list[str]) -> int:
    try:
        path, minimum, modules = parse_args(argv)
    except ValueError as error:
        print(error, file=sys.stderr)
        return 2
    with open(path, encoding="utf-8") as handle:
        totals = module_totals(json.load(handle))
    failed = False
    for module, (covered, count) in sorted(totals.items()):
        percent = 100.0 * covered / count if count else 100.0
        required = modules.get(module, minimum)
        ok = percent >= required
        failed |= not ok
        print(f"{'ok ' if ok else 'LOW'} {module:24} {percent:5.1f}%  (min {required:.0f}%, {covered}/{count} lines)")
    if failed:
        print("error: Swift package coverage is below the required minimum.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
