"""Why did plain Codex re-propose already-tested genes in some runs and not others? (no model calls)

Reconstructs, from each run's trace and workspace:
  - when the agent first persisted screening results to disk, and the last round it updated them
  - for every repeat (gene re-proposed in round r): the round it was first tested, and whether that
    gene was present in any workspace file written before round r ("on disk")
  - per round: did the agent run a filter against a persisted tested-set before proposing?
  - compactions per round (all compaction summaries in these runs are empty / encrypted)

Rounds are numbered 1..100 as the server and the agent's own file names do (run.json "round" + 1).

    python3 -I ours/repeat_mechanism.py [hyp_base_s0 hyp_base_s1 hyp_base_s2 v3_base_s0]
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GENE = re.compile(r"G\d{5}")
FNAME = re.compile(r"[A-Za-z_]*\d*[A-Za-z_]*\.json")
CUMULATIVE = ("screen_records.json", "screen_state.json", "all_scores.json")
# a persisted tested-set source referenced in a command
SOURCE = re.compile(r"glob\(['\"]round|round\*|round\[0-9\]|" + "|".join(map(re.escape, CUMULATIVE)))
# an exclusion filter
FILTER = re.compile(r"not in (seen|tested|done|used|excl|prev|all_|banned)|!\s*(seen|tested|done|used)\.has|"
                    r"\.difference\(|-\s*(seen|tested)\b|if \S+ not in \w+")


TESTED_ARR = re.compile(r'"(accepted|already_tested|tested|known_tested)"\s*:\s*\[([^\]]*)\]')
TESTED_ID = re.compile(r'"(?:id|gene_id)"\s*:\s*"(G\d{5})"')


def recorded_tested(text):
    """Genes a file records as tested (accepted / already_tested / result ids), not mere mentions."""
    t = text
    for _ in range(4):
        t = t.replace('\\"', '"').replace('\\\\', '\\')
    out = set(TESTED_ID.findall(t))
    for _, arr in TESTED_ARR.findall(t):
        out.update(GENE.findall(arr))
    return out


def timeline(name):
    rd = sorted((ROOT / "ours/runs").glob(f"{name}-*"))[-1]
    ev = []
    for s in (rd / "trace").glob("step_*"):
        c = s / "compaction.json"
        if c.exists():
            cj = json.loads(c.read_text())
            ev.append((cj["timestamp"], "COMPACT", cj, s))
        for call in s.glob("call_*"):
            m = json.loads((call / "meta.json").read_text())
            ev.append((m["timestamp"], json.loads((call / "action.json").read_text()).get("tool"),
                       json.loads((call / "action.json").read_text()), call))
    ev.sort(key=lambda e: e[0])
    out, r = [], 1
    for t, tool, a, p in ev:
        out.append((r, tool, a, p))
        if tool == "mcp__bda__end_round":
            r += 1
    return rd, out


def text_of(a):
    args = a.get("arguments", {}) if isinstance(a, dict) else {}
    x = args.get("cmd") or args.get("input") or args
    return x[-1] if isinstance(x, list) else (x if isinstance(x, str) else json.dumps(x))


def analyse(name):
    rd, ev = timeline(name)
    rounds = json.loads((ROOT / "ours/evals" / name / "run.json").read_text())["rounds"]
    first_tested, tested_before = {}, []
    for r in rounds:
        tested_before.append(set(first_tested))
        for g in r["accepted"]:
            first_tested.setdefault(g, r["round"] + 1)
    # workspace files: round first mentioned in trace (= write round), last round mentioned in a write
    first_seen, last_write = {}, {}
    for r, tool, a, p in ev:
        if tool == "COMPACT":
            continue
        s = json.dumps(a)
        for f in set(FNAME.findall(s)):
            if (rd / "workspace" / f).exists():
                first_seen.setdefault(f, r)
                if tool == "FileChange" or re.search(rf"(>\s*|Add File: |Update File: |open\(['\"]){re.escape(f)}['\"]?(,\s*['\"]w)?", s) \
                        or (f in s and re.search(r"json\.dump\(|writeFile|write_text", s)):
                    last_write[f] = r
    genes_in = {f: set(GENE.findall((rd / "workspace" / f).read_text())) for f in first_seen}
    tested_in = {f: recorded_tested((rd / "workspace" / f).read_text()) for f in first_seen}
    # helper scripts written outside the workspace that filter against the persisted set (e.g. s1's select23.py)
    filter_scripts = set()
    for r, tool, a, p in ev:
        if tool == "exec_command":
            t = text_of(a)
            for sc in re.findall(r"(?:cat > |open\(['\"])(\S+?\.py)", t):
                if SOURCE.search(t) and (FILTER.search(t) or "banned" in t):
                    filter_scripts.add(sc)
            # scripts copied/patched from an existing filter script (select21.py -> select22.py -> ...)
            for sc in re.findall(r"open\(['\"](\S+?\.py)['\"],\s*['\"]w", t):
                if any(f in t for f in filter_scripts):
                    filter_scripts.add(sc)
    first_file_round = min(first_seen.values()) if first_seen else None
    cum = [f for f in first_seen if f in CUMULATIVE]
    # per round: filtered proposals? compactions?
    per = {}
    for r, tool, a, p in ev:
        d = per.setdefault(r, {"compact": 0, "filtered": False, "proposed": False, "filter_before_propose": False})
        if tool == "COMPACT":
            d["compact"] += 1
        elif tool == "mcp__bda__propose":
            if not d["proposed"]:
                d["filter_before_propose"] = d["filtered"]
            d["proposed"] = True
        elif tool in ("exec", "exec_command"):
            t = text_of(a)
            if SOURCE.search(t) and FILTER.search(t) or any(re.search(rf"python3? {re.escape(sc)}", t)
                                                            for sc in filter_scripts):
                d["filtered"] = True
    reps = []
    for r in rounds:
        rr = r["round"] + 1
        for g in r.get("repeats", []):
            on_disk = any(g in genes_in[f] for f, w in first_seen.items() if w < rr)
            rec = any(g in tested_in[f] for f, w in first_seen.items() if w < rr)
            reps.append((rr, g, first_tested.get(g), on_disk, rec))
    n = len(reps)
    pre = sum(1 for _, _, t0, *_ in reps if first_file_round and t0 is not None and t0 < first_file_round)
    rep_rounds = {rr for rr, *_ in reps}
    filt = [r for r in per if per[r]["proposed"] and per[r]["filter_before_propose"]]
    return {
        "run": name,
        "repeats": n,
        "first repeat round": min(rep_rounds) if rep_rounds else None,
        "first round results written to disk": first_file_round,
        "cumulative tested-set file": ",".join(cum) or "none (per-round roundN.json only)",
        "cumulative file first written / last written": ",".join(f"{first_seen[f]}/{last_write.get(f)}" for f in cum) or "-",
        "last round any results file written": max(last_write.values()) if last_write else None,
        "genes tested before first results file": sum(1 for t0 in first_tested.values()
                                                                if first_file_round and t0 < first_file_round),
        "repeats of genes first tested before first file": pre,
        "tested genes never recorded as tested in any workspace file": len(
            set(first_tested) - set().union(*tested_in.values())),
        "  of which first tested before first file": len(
            {g for g, t0 in first_tested.items() if first_file_round and t0 < first_file_round}
            - set().union(*tested_in.values())),

        "repeats whose gene was NOT in any earlier workspace file": sum(1 for *_, d, _ in reps if not d),
        "repeats whose gene an earlier file recorded as tested (filter/parse miss)": sum(1 for *_, x in reps if x),
        "repeats whose gene was NOT recorded as tested on disk before that round": sum(1 for *_, x in reps if not x),
        "repeats of a gene already repeated in an earlier round": sum(
            1 for i, (rr, g, *_) in enumerate(reps) if any(g == g2 and r2 < rr for r2, g2, *_ in reps[:i])),
        "filter helper scripts": ",".join(sorted(filter_scripts)) or "-",
        "rounds proposing after a filter vs persisted set": f"{len(filt)}/{sum(1 for r in per if per[r]['proposed'])}",
        "repeats in filtered rounds / unfiltered rounds": f"{sum(1 for rr, *_ in reps if rr in filt)}/"
                                                          f"{sum(1 for rr, *_ in reps if rr not in filt)}",
        "compactions (all empty text)": sum(d["compact"] for d in per.values()),
        "repeats in rounds with/without compaction": f"{sum(1 for rr, *_ in reps if per.get(rr, {}).get('compact'))}/"
                                                     f"{sum(1 for rr, *_ in reps if not per.get(rr, {}).get('compact'))}",
    }


if __name__ == "__main__":
    for name in sys.argv[1:] or ["hyp_base_s0", "hyp_base_s2", "hyp_base_s1", "v3_base_s0"]:
        print(json.dumps(analyse(name), indent=1))
