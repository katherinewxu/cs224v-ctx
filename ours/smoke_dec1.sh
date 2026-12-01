#!/bin/bash
# Smoke test of the Dec 1 /tmp changes with the Friday settings: 3 rounds x 8 genes, both arms, then checks.
set -u
cd "$(dirname "$0")/.."
export FEATURES=depmap HISTORY=none REPORT_EVERY=3 HYPOTHESIS_EVERY=3 REPEAT_COST=1
export HYP_FRESH=1 HYP_DENOM=found HYP_DEDUP=1 MAX_WEEKLY=100
ours/run_list.sh 16000 3 8 1200 smoke_tmp_base:codex-shipped smoke_tmp_ours:codex
for n in smoke_tmp_base smoke_tmp_ours; do
  r=$(ls -d ours/runs/$n-* 2>/dev/null | tail -1)
  echo "== $n  run=$r"
  echo "  rounds done: $(python3 -I -c "import json;print(len(json.load(open('ours/evals/$n/run.json'))['rounds']))" 2>&1)"
  echo "  tmp_before.txt: $([ -s ours/evals/$n.tmp_before.txt ] && echo ok || echo MISSING)"
  echo "  TMPDIR moved:   $([ -d ours/tmp_leftovers/$n.TMPDIR ] && echo ok || echo MISSING) ; left in /tmp: $([ -e /private/tmp/bda-$n ] && echo YES || echo no)"
  echo "  quarantine:     $(/usr/bin/grep -h 'moved' ours/evals/$n.server.log | tail -1 | cut -c1-200)"
  [ -n "$r" ] && python3 -I ours/audit_trace.py "$r" | python3 -I -c "import json,sys; d=json.loads(sys.stdin.read().split('\ninput tokens')[0]); print('  audit: tmp_before_checked', d['tmp_before_checked'], 'tmp_paths', d['tmp_paths'], 'flags', d['isolation_flags'])"
done
echo "smoke done $(date)"
