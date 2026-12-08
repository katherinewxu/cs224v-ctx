#!/bin/bash
# Run arms in order with the weekly-quota guard: run_list.sh CW ROUNDS BATCH WALL_S NAME:HARNESS[:ENV=VAL,...] ...
# Common env (FEATURES, HISTORY, REPORT_EVERY, GATE) passes through; per-arm ENV=VAL pairs are added for that arm.
# If a run dies on a transient provider or network error, rerun it from round 1 (the harness cannot resume), up to
# RETRIES extra tries (default 4). Capacity errors wait RETRY_WAIT s (default 1800); network errors wait NET_WAIT s
# (default 120) and then until DNS works again. Usage limits, wall-clock ends and other failures are not retried.
# Each try takes the first unused name of NAME, NAME_r2, NAME_r3, ...; partial runs stay under their own name.
set -u
CW=$1; R=$2; B=$3; WALL=$4; shift 4; MAX=${MAX_WEEKLY:-70}; RETRIES=${RETRIES:-4}; RETRY_WAIT=${RETRY_WAIT:-1800}; NET_WAIT=${NET_WAIT:-120}
HERE=$(cd "$(dirname "$0")" && pwd)
weekly() {
  f=$(ls -t $(find "$HERE/runs" -path '*sessions*' -name '*.jsonl' 2>/dev/null) 2>/dev/null | head -1)
  [ -n "$f" ] && grep -o '"primary":{"used_percent":[0-9.]*' "$f" | tail -1 | grep -o '[0-9.]*$' || echo 0
}
free_name() {  # first of NAME, NAME_r2, ... with no evals folder
  n=$1; k=1
  while [ -e "$HERE/evals/$n" ]; do k=$((k + 1)); n="${1}_r$k"; done
  echo "$n"
}
failure_kind() {  # capacity | network | other, from the newest run folder of $1
  r=$(ls -d "$HERE/runs/$1"-*T* 2>/dev/null | tail -1)
  [ -n "$r" ] && python3 -I "$HERE/failure_kind.py" "$r/run.json" 2>/dev/null || echo other
}
online() { python3 -I -c "import socket; socket.create_connection(('chatgpt.com', 443), 10).close()" 2>/dev/null; }
for spec in "$@"; do
  IFS=: read -r name harness extra <<< "$spec"
  try=1
  while :; do
    until online; do echo "$(date) offline; checking again in 60s"; sleep 60; done
    run=$(free_name "$name")
    u=$(weekly); echo "$(date) weekly quota ${u}%"
    python3 -c "import sys; sys.exit(0 if float('$u') <= $MAX else 1)" || { echo "STOP: weekly quota ${u}% > ${MAX}%"; exit 2; }
    echo "$(date) starting $run"
    env ${extra:+$(echo "$extra" | tr , ' ')} "$HERE/run_bda.sh" "$run" "$harness" "$CW" "$R" "$B" "$WALL" > "$HERE/$run.log" 2>&1
    rc=$?; kind=$(failure_kind "$run"); echo "$(date) $run exit $rc ($kind)"
    case "$kind" in capacity) wait=$RETRY_WAIT ;; network) wait=$NET_WAIT ;; *) break ;; esac
    [ "$try" -gt "$RETRIES" ] && { echo "$(date) $name: $kind failure after $try tries, giving up"; break; }
    try=$((try + 1))
    echo "$(date) $name: $kind failure; retrying in ${wait}s"; sleep "$wait"
  done
done
echo "$(date) list done; weekly $(weekly)%"
