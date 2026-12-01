"""Move agent-written files out of /tmp so a later run cannot read them (no model calls).

macOS's sandbox lets the agent write anywhere in /tmp, and /tmp is shared across runs: e.g. v3_ours_s1
listed and read /tmp/screen22.py written by v3_base_s1. Gene IDs are re-permuted per run (secret seed),
so nothing leaked, but runs should not see each other's files. A /tmp entry is moved only if some run's
trace names it as /tmp/<name> (or /private/tmp/<name>) and it is a file or folder owned by this user, so
unrelated files in /tmp are never touched. Files go to ours/tmp_leftovers/<label>/ (kept as evidence).

    python3 -I ours/tmp_quarantine.py --all [--dry-run]         # every run's trace; label pre-<date>
    python3 -I ours/tmp_quarantine.py --run NAME [--dry-run]    # newest ours/runs/NAME-*; run_bda.sh calls this
"""
import argparse
import datetime
import os
import re
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = Path("/private/tmp")
NAME = re.compile(r"(?:/private)?/tmp/([A-Za-z0-9_.\-]+)")


def referenced(run_dirs):
    names = set()
    for rd in run_dirs:
        for a in rd.glob("trace/*/call_*/action.json"):
            names |= set(NAME.findall(a.read_text(errors="replace")))
    return names


def main():
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--all", action="store_true")
    g.add_argument("--run")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    if a.all:
        runs, label = sorted((HERE / "runs").glob("*-*T*")), "pre-" + datetime.date.today().isoformat()
    else:
        runs, label = sorted((HERE / "runs").glob(f"{a.run}-*T*"))[-1:], a.run
    dest = HERE / "tmp_leftovers" / label
    moved = []
    for n in sorted(referenced(runs)):
        p = TMP / n
        if not (p.is_file() or p.is_dir()) or p.is_symlink() or p.stat().st_uid != os.getuid():
            continue
        moved.append(n)
        if not a.dry_run:
            dest.mkdir(parents=True, exist_ok=True)
            shutil.move(str(p), str(dest / n))
    print(f"{'would move' if a.dry_run else 'moved'} {len(moved)} /tmp entries -> {dest}: {moved}")


if __name__ == "__main__":
    main()
