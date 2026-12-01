"""Every /tmp path (and ls of /tmp) used by any run; list paths touched by more than one run, in time order."""
import json, glob, re, os, collections
P = re.compile(r"(?:/private)?/tmp(?:/[A-Za-z0-9_.\-]+)+|(?:/private)?/tmp/?(?=[\s'\"]|$)")
use = collections.defaultdict(list); lstmp = []
for d in sorted(glob.glob("ours/runs/*-*/")):
    run = os.path.basename(d.rstrip("/"))
    for c in glob.glob(d + "trace/*/call_*"):
        try:
            m = json.load(open(c + "/meta.json")); act = json.load(open(c + "/action.json"))
        except Exception: continue
        a = act.get("arguments", {}) or {}
        t = str(a.get("input") or a.get("cmd") or a.get("command") or a)
        if act.get("tool") == "exec": continue  # its exec_command child is recorded too
        for p in set(P.findall(t)):
            p = p.replace("/private", "").rstrip("/")
            use[p].append((m["timestamp"], run, c))
        if re.search(r"\b(ls|find)\b[^|;&\n]*(?:/private)?/tmp\b", t): lstmp.append((m["timestamp"], run, t[:160]))
print("paths touched by more than one run:")
for p, us in sorted(use.items()):
    runs = sorted({r for _, r, _ in us}, key=lambda r: min(ts for ts, rr, _ in us if rr == r))
    if len(runs) > 1: print(f"  {p}: " + " -> ".join(runs))
print("\nruns that listed /tmp:")
for x in sorted(lstmp): print("  ", x[0][:19], x[1], "|", x[2].replace("\n", " "))
print("\nruns using /tmp at all:", sorted({r for us in use.values() for _, r, _ in us}))
