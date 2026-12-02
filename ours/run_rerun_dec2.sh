#!/bin/bash
# Reruns of the Dec 1 runs killed by "model is at capacity": v3 seed 2 prototype, hint seed 1 (both arms),
# 64K no-files plain Codex. run_list.sh now retries capacity failures (every RETRY_WAIT s, as NAME_r2 ...).
#   nohup caffeinate -i ~/projects/cs224v-ctx/ours/run_rerun_dec2.sh > ~/projects/cs224v-ctx/ours/rerun_dec2.out 2>&1 &
cd "$(dirname "$0")/.." || exit 1
export MAX_WEEKLY=${MAX_WEEKLY:-80}
( export FEATURES=depmap HISTORY=none REPORT_EVERY=10 HYPOTHESIS_EVERY=10 REPEAT_COST=1 HYP_FRESH=1 HYP_DENOM=found HYP_DEDUP=1
  ours/run_list.sh 16000 100 32 21600 v3_ours_s2:codex ) || { echo "v3_ours_s2 stopped"; exit 1; }
( export FEATURES=depmap HISTORY=none REPORT_EVERY=10 HYPOTHESIS_EVERY=10 REPEAT_COST=1 HYP_FRESH=1 HYP_DENOM=found HYP_DEDUP=1 HYP_HINT=1
  ours/run_list.sh 16000 100 32 21600 hint_base_s1:codex-shipped hint_ours_s1:codex ) || { echo "hint seed 1 stopped"; exit 1; }
( export FEATURES=depmap HISTORY=none REPORT_EVERY=10 NOFILES=1
  ours/run_list.sh 64000 100 32 21600 nf_base_cw64k_s0:codex-shipped )
echo "$(date) all done"
