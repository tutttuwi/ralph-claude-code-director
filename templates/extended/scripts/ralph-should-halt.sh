#!/usr/bin/env bash
# work-select が HALT を返すとき exit 0（ループ中断）。それ以外は exit 1。
# ralph_loop.sh が Claude 呼び出し前に実行する。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

ws="$("${ROOT}/.ralph/scripts/ralph-work-select.sh")"
if [[ "$ws" == HALT\|* ]]; then
  echo "$ws"
  exit 0
fi
exit 1
