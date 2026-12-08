#!/bin/bash
# Runs still missing after Dec 2 (network errors, then a laptop reboot): v3 seed 2 prototype, 64K no-files plain
# Codex, hint seed 1 plain Codex, in that order of importance. The Dec 2 partials keep their names, so their
# reruns are named v3_ours_s2_r2 and hint_base_s1_r2.
#   nohup caffeinate -i ~/projects/cs224v-ctx/ours/run_rerun_dec6.sh > ~/projects/cs224v-ctx/ours/rerun_dec6.out 2>&1 &
cd "$(dirname "$0")/.." || exit 1
export MAX_WEEKLY=${MAX_WEEKLY:-80}
V3="FEATURES=depmap HISTORY=none REPORT_EVERY=10 HYPOTHESIS_EVERY=10 REPEAT_COST=1 HYP_FRESH=1 HYP_DENOM=found HYP_DEDUP=1"
( export $V3; ours/run_list.sh 16000 100 32 21600 v3_ours_s2:codex ) || { echo "v3_ours_s2 stopped"; exit 1; }
( export FEATURES=depmap HISTORY=none REPORT_EVERY=10 NOFILES=1
  ours/run_list.sh 64000 100 32 21600 nf_base_cw64k_s0:codex-shipped ) || { echo "64K run stopped"; exit 1; }
( export $V3 HYP_HINT=1; ours/run_list.sh 16000 100 32 21600 hint_base_s1:codex-shipped )
echo "$(date) all done"
