#!/usr/bin/env bash
# ゲート状態と未決定件数の要約を表示（ralph-monitor 用）。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

if grep -q '_未決定の人間判断はありません_' .ralph/decisions-pending.md 2>/dev/null; then
  pending=0
else
  pending="$(grep -cE '^\| \.ralph/plans/' .ralph/decisions-pending.md 2>/dev/null || true)"
  pending="${pending:-0}"
fi

if .ralph/scripts/ralph-gate.sh >/dev/null 2>&1; then
  gate="open"
else
  gate="blocked"
fi

echo "ralph-hint: gate=${gate} pending_decisions=${pending}"
