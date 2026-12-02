#!/bin/bash
# Run arms in order with the weekly-quota guard: run_list.sh CW ROUNDS BATCH WALL_S NAME:HARNESS[:ENV=VAL,...] ...
# Common env (FEATURES, HISTORY, REPORT_EVERY, GATE) passes through; per-arm ENV=VAL pairs are added for that arm.
# If a run ends with "model is at capacity" (provider outage, Dec 1), wait RETRY_WAIT s (default 1800) and rerun it
# as NAME_r2, NAME_r3, ... up to RETRIES extra tries (default 4). The partial run stays under its own name.
set -u
CW=$1; R=$2; B=$3; WALL=$4; shift 4; MAX=${MAX_WEEKLY:-70}; RETRIES=${RETRIES:-4}; RETRY_WAIT=${RETRY_WAIT:-1800}
HERE=$(cd "$(dirname "$0")" && pwd)
weekly() {
  f=$(ls -t $(find "$HERE/runs" -path '*sessions*' -name '*.jsonl' 2>/dev/null) 2>/dev/null | head -1)
  [ -n "$f" ] && grep -o '"primary":{"used_percent":[0-9.]*' "$f" | tail -1 | grep -o '[0-9.]*$' || echo 0
}
at_capacity() {  # did the newest run folder of $1 end on a capacity error?
  r=$(ls -d "$HERE/runs/$1"-*T* 2>/dev/null | tail -1)
  [ -n "$r" ] && python3 -I -c "import json,sys; d=json.load(open(sys.argv[1])); sys.exit(0 if 'capacity' in str(d.get('exit_detail','')) else 1)" "$r/run.json" 2>/dev/null
}
for spec in "$@"; do
  IFS=: read -r name harness extra <<< "$spec"
  try=1; run=$name
  while :; do
    u=$(weekly); echo "$(date) weekly quota ${u}%"
    python3 -c "import sys; sys.exit(0 if float('$u') <= $MAX else 1)" || { echo "STOP: weekly quota ${u}% > ${MAX}%"; exit 2; }
    env ${extra:+$(echo "$extra" | tr , ' ')} "$HERE/run_bda.sh" "$run" "$harness" "$CW" "$R" "$B" "$WALL" > "$HERE/$run.log" 2>&1
    rc=$?; echo "$(date) $run exit $rc"
    at_capacity "$run" || break
    [ "$try" -gt "$RETRIES" ] && { echo "$(date) $name: model at capacity after $try tries, giving up"; break; }
    try=$((try + 1)); run="${name}_r$try"
    echo "$(date) $name: model at capacity; retrying as $run in ${RETRY_WAIT}s"; sleep "$RETRY_WAIT"
  done
done
echo "$(date) list done; weekly $(weekly)%"
