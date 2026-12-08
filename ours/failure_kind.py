"""Classify how an `ours run` ended, for run_list.sh: ok | capacity | network | other.

    python3 -I ours/failure_kind.py ours/runs/<run>/run.json

Only `failed` runs can be retried: usage limits, wall-clock ends, kills and setup errors are `other`.
"""
import json
import re
import sys

CAPACITY = re.compile(r"at capacity|overloaded", re.I)
NETWORK = re.compile(r"gaierror|connection (failed|reset|refused|error|closed)|error sending request|"
                     r"stream disconnected|network is unreachable|timed out|\b50[234]\b", re.I)


def kind(d: dict) -> str:
    if d.get("exit_reason") == "completed":
        return "ok"
    if d.get("exit_reason") != "failed":
        return "other"
    detail = str(d.get("exit_detail") or "")
    if re.search(r"usage limit", detail, re.I):
        return "other"
    return "capacity" if CAPACITY.search(detail) else "network" if NETWORK.search(detail) else "other"


if __name__ == "__main__":
    print(kind(json.load(open(sys.argv[1]))))
