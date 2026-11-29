#!/bin/bash
# Paper runs after the weekly reset (Fri Dec 4, ~16:56). Waits until START, then runs in order:
#   1. v3 seed 2, both arms               (skip with SKIP_V3=1, e.g. if Karen ran it)
#   2. strategy hint seed 1, both arms    (HYP_HINT=1)
#   3. context-window sweep: plain Codex, no files, 64K window (same settings as nf_base_s0/s1 at 16K)
# About 29% of weekly usage per pair and ~5 h; the sweep run ~10-15%. Total ~12 h.
# Launch from anywhere (caffeinate keeps the Mac awake; keep it plugged in, lid open):
#   nohup caffeinate -i ~/projects/cs224v-ctx/ours/run_after_reset.sh > ~/projects/cs224v-ctx/ours/after_reset.out 2>&1 &
# The usage guard reads the newest run log, which still shows the pre-reset 85% until a new run starts,
# so the first run skips the guard (MAX_WEEKLY=100); later runs stop above MAX_WEEKLY (default 80).
cd "$(dirname "$0")/.." || exit 1
START=${START:-"2026-12-04 17:30"}
target=$(date -j -f "%Y-%m-%d %H:%M" "$START" +%s) || exit 1
echo "$(date) waiting until $START"
while [ "$(date +%s)" -lt "$target" ]; do sleep 300; done
echo "$(date) starting"
CAP=${MAX_WEEKLY:-80}
FIRST=100
if [ "${SKIP_V3:-0}" != 1 ]; then
  MAX_WEEKLY=$FIRST SEEDS=2 ours/run_v3_s12.sh || { echo "v3 seed 2 stopped (exit $?)"; exit 1; }
  FIRST=$CAP
fi
(
  export FEATURES=depmap HISTORY=none REPORT_EVERY=10 HYPOTHESIS_EVERY=10 REPEAT_COST=1
  export HYP_FRESH=1 HYP_DENOM=found HYP_DEDUP=1 HYP_HINT=1 MAX_WEEKLY=$FIRST
  ours/run_list.sh 16000 100 32 21600 hint_base_s1:codex-shipped hint_ours_s1:codex
) || { echo "hint seed 1 stopped"; exit 1; }
(
  export FEATURES=depmap HISTORY=none REPORT_EVERY=10 NOFILES=1 MAX_WEEKLY=$CAP
  ours/run_list.sh 64000 100 32 21600 nf_base_cw64k_s0:codex-shipped
)
echo "$(date) all done"
