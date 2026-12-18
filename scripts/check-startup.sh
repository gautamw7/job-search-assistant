#!/usr/bin/env bash
# Startup guard: runs the unpacked app 3 times and checks the median time to first paint.
# Usage: scripts/check-startup.sh [path-to-app-binary]
# Env:   MAX_PAINT_MS (default 1200)   PAINT_MARK (default splash-paint, written by frontend/index.html)
# Prints each run's marks (ms since launch) and the median. Exits 1 if the median is over the limit.
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

APP="${1:-$ROOT/src-tauri/target/release/job-search-assistant}"
MAX_MS="${MAX_PAINT_MS:-1200}"
PAINT="${PAINT_MARK:-splash-paint}"
RUNS=3

if [ ! -x "$APP" ]; then
  echo "App binary not found or not executable: $APP" >&2
  exit 1
fi

median() {
  sort -n | awk '{ a[NR] = $1 } END { if (NR == 0) exit 1; if (NR % 2) print a[(NR + 1) / 2]; else print (a[NR / 2] + a[NR / 2 + 1]) / 2 }'
}

paints=()
for i in $(seq 1 "$RUNS"); do
  F=$(mktemp)
  T0=$(( $(date +%s%N) / 1000000 ))
  # setsid gives the app its own process group, so one kill ends it and its backend child.
  COLD_OPEN_TIMING_FILE="$F" setsid "$APP" >/dev/null 2>&1 &
  PID=$!
  for _ in $(seq 1 300); do
    grep -q "^$PAINT " "$F" 2>/dev/null && grep -q "^backend-ready " "$F" 2>/dev/null && break
    sleep 0.05
  done
  paint_ms=$(awk -v l="$PAINT" '$1 == l { print $2 }' "$F" | head -1)
  ready_ms=$(awk '$1 == "backend-ready" { print $2 }' "$F" | head -1)
  kill -TERM -- "-$PID" 2>/dev/null
  wait "$PID" 2>/dev/null
  rm -f "$F"

  if [ -z "$paint_ms" ]; then
    echo "run $i: no '$PAINT' mark was written" >&2
    exit 1
  fi
  paint=$(( paint_ms - T0 ))
  if [ -n "$ready_ms" ]; then ready=$(( ready_ms - T0 )); else ready="n/a"; fi
  echo "run $i: $PAINT=${paint}ms backend-ready=${ready}ms"
  paints+=("$paint")
done

med=$(printf "%s\n" "${paints[@]}" | median)
echo "median $PAINT=${med}ms (limit ${MAX_MS}ms)"
if awk -v m="$med" -v l="$MAX_MS" 'BEGIN { exit !(m > l) }'; then
  echo "FAIL: median over the limit" >&2
  exit 1
fi
echo "OK"
