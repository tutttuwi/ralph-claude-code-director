#!/usr/bin/env bash
# ループ停止時の原因を一覧表示（サーキットブレーカー・ゲート・API 制限・permission denied 等）。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RALPH="${ROOT}/.ralph"
cd "$ROOT"

require_jq() {
  if ! command -v jq >/dev/null 2>&1; then
    echo "ralph-diagnose-halt: jq が必要です (brew install jq)" >&2
    exit 1
  fi
}

section() {
  echo ""
  echo "━━ $1 ━━"
}

require_jq

echo "==> Ralph 停止原因の診断 ($(date '+%Y-%m-%d %H:%M:%S'))"
echo "    詳細: docs/ralph.md / .ralph/docs/operations.md"

# --- ループ状態 (status.json) ---
section "1. ループ状態 (.ralph/status.json)"
if [[ -f "${RALPH}/status.json" ]]; then
  jq -r '
    "  status:          \(.status // "?")",
    "  last_action:     \(.last_action // "?")",
    "  exit_reason:     \(.exit_reason // "(なし)")",
    "  current_task:    \(.current_task // "(なし)")",
    "  loop_count:      \(.loop_count // "?")",
    "  calls_this_hour: \(.calls_made_this_hour // 0)/\(.max_calls_per_hour // "?")",
    "  next_reset:      \(.next_reset // "(なし)")",
    "  timestamp:       \(.timestamp // "?")"
  ' "${RALPH}/status.json"
  st="$(jq -r '.status // ""' "${RALPH}/status.json")"
  la="$(jq -r '.last_action // ""' "${RALPH}/status.json")"
  case "$st" in
    halted)
      echo "  → ループは停止中 (halted)。下記 2〜5 を確認。"
      ;;
    paused)
      echo "  → API 制限等で一時停止 (paused)。next_reset まで待機または ralph.log を確認。"
      ;;
    running)
      echo "  → status は running。別ターミナルで ralph が動いている可能性あり。"
      ;;
    completed)
      echo "  → 正常終了 (completed)。.response_analysis の work_summary を確認。"
      ;;
  esac
  case "$la" in
    *circuit_breaker*) echo "  → サーキットブレーカーが原因の可能性が高い（セクション 2）。" ;;
    *permission*) echo "  → ツール拒否が原因の可能性が高い（セクション 5）。" ;;
  esac
else
  echo "  (status.json がありません — ralph 未起動または古い環境)"
fi

# --- サーキットブレーカー ---
section "2. サーキットブレーカー (.ralph/.circuit_breaker_state)"
if [[ -f "${RALPH}/.circuit_breaker_state" ]]; then
  jq -r '
    "  state:                        \(.state // "?")",
    "  reason:                       \(.reason // "(なし)")",
    "  consecutive_permission_denials: \(.consecutive_permission_denials // 0)",
    "  consecutive_no_progress:      \(.consecutive_no_progress // 0)",
    "  consecutive_same_error:       \(.consecutive_same_error // 0)",
    "  opened_at:                    \(.opened_at // "(なし)")",
    "  last_change:                  \(.last_change // "(なし)")"
  ' "${RALPH}/.circuit_breaker_state"
  cb_state="$(jq -r '.state // ""' "${RALPH}/.circuit_breaker_state")"
  if [[ "$cb_state" == "OPEN" ]]; then
    echo "  → CB が OPEN。リセット前に根本原因を修正: ralph --reset-circuit"
    pd="$(jq -r '.consecutive_permission_denials // 0' "${RALPH}/.circuit_breaker_state")"
    np="$(jq -r '.consecutive_no_progress // 0' "${RALPH}/.circuit_breaker_state")"
    se="$(jq -r '.consecutive_same_error // 0' "${RALPH}/.circuit_breaker_state")"
    [[ "$pd" -ge 2 ]] && echo "     · permission denied 連続 → セクション 5、.ralph/docs/permissions.md"
    [[ "$np" -ge 2 ]] && echo "     · 進捗なし連続 → fix_plan のタスクを具体化"
    [[ "$se" -ge 2 ]] && echo "     · 同一エラー連続 → make lint / make test を手元で再現"
  elif [[ "$cb_state" == "CLOSED" ]]; then
    echo "  → CB は CLOSED（正常）。停止原因は CB 以外の可能性。"
  fi
else
  echo "  (.circuit_breaker_state がありません)"
fi

section "2b. CB 履歴（直近 3 件）"
if [[ -f "${RALPH}/.circuit_breaker_history" ]]; then
  jq -r '.[-3:][] | "  \(.timestamp) loop=\(.loop) \(.from_state)→\(.to_state): \(.reason)"' \
    "${RALPH}/.circuit_breaker_history" 2>/dev/null || echo "  (履歴の解析に失敗)"
else
  echo "  (.circuit_breaker_history がありません)"
fi

# --- 実装ゲート（人間判断） ---
section "3. 実装ゲート（未決定の人間判断）"
if "${RALPH}/scripts/ralph-gate.sh" >/tmp/ralph-diagnose-gate.out 2>/tmp/ralph-diagnose-gate.err; then
  gate_code=0
else
  gate_code=$?
fi
while IFS= read -r line; do
  echo "  $line"
done </tmp/ralph-diagnose-gate.out 2>/dev/null || true
if [[ "$gate_code" -eq 2 ]]; then
  echo "  → ゲート遮断 (exit 2)。プロダクト実装は止まるが、CB とは別。make ralph で解消。"
elif [[ "$gate_code" -eq 0 ]]; then
  echo "  → ゲートは開放 (exit 0)。停止原因はゲート以外の可能性が高い。"
fi
pending=0
if grep -q '_未決定の人間判断はありません_' "${RALPH}/decisions-pending.md" 2>/dev/null; then
  pending=0
else
  pending="$(grep -cE '^\| \.ralph/plans/' "${RALPH}/decisions-pending.md" 2>/dev/null || true)"
  pending="${pending:-0}"
fi
echo "  pending_decisions: ${pending}  (make ralph-decisions / make ralph-decisions-resolve)"

# --- 直近ループ解析 ---
section "4. 直近ループ解析 (.ralph/.response_analysis)"
if [[ -f "${RALPH}/.response_analysis" ]] && [[ -s "${RALPH}/.response_analysis" ]]; then
  jq -r '
    if .analysis then
      "  work_summary:  \(.analysis.work_summary // "(なし)")",
      "  exit_signal:   \(.analysis.exit_signal // "(なし)")",
      "  current_task:  \(.analysis.current_task // .current_task // "(なし)")"
    else
      "  (analysis フィールドなし)",
      (. | tostring)
    end
  ' "${RALPH}/.response_analysis" 2>/dev/null || echo "  (JSON 解析に失敗 — jq . .ralph/.response_analysis で確認)"
else
  echo "  (.response_analysis なしまたは空)"
fi

# --- permission denials ---
section "5. ツール拒否 (permission_denials)"
latest_log=""
latest_log=$(ls -t "${RALPH}"/logs/claude_output_*.log 2>/dev/null | head -1 || true)
if [[ -n "$latest_log" && -f "$latest_log" ]]; then
  echo "  log: ${latest_log#"$ROOT"/}"
  denials="$(jq -c '.permission_denials // empty' "$latest_log" 2>/dev/null || true)"
  if [[ -n "$denials" && "$denials" != "null" && "$denials" != "[]" ]]; then
    jq -r '.permission_denials[]? |
      "  · tool=\(.tool_name // "?")",
      "    command=\(.tool_input.command // .tool_input // "?")"
    ' "$latest_log" 2>/dev/null || echo "  $denials"
    echo "  → .ralph/docs/permissions.md の代替手段を使う。deny ツールを試行しない。"
  else
    echo "  (直近ログに permission_denials なし)"
  fi
else
  echo "  (claude_output_*.log がありません)"
fi

# --- 作業選択 ---
section "6. 次の作業 (work-select)"
if [[ -x "${RALPH}/scripts/ralph-work-select.sh" ]]; then
  ws="$("${RALPH}/scripts/ralph-work-select.sh" 2>/dev/null || true)"
  echo "  ${ws:-"(出力なし)"}"
else
  echo "  (ralph-work-select.sh がありません)"
fi

# --- ログ末尾 ---
section "7. ralph.log 末尾（最大 15 行）"
if [[ -f "${RALPH}/logs/ralph.log" ]]; then
  tail -15 "${RALPH}/logs/ralph.log" | sed 's/^/  /'
else
  echo "  (.ralph/logs/ralph.log がありません)"
fi

section "推奨コマンド"
echo "  make ralph-status-hint          # ゲート要約のみ"
echo "  jq . .ralph/.circuit_breaker_state"
echo "  make ralph-stream-summary       # ストリーム要約（--follow は Makefile 参照）"
echo "  ralph --reset-circuit           # CB リセット（根本原因修正後）"
echo "  make ralph                      # 再開（未決定があれば対話 resolve）"

rm -f /tmp/ralph-diagnose-gate.out /tmp/ralph-diagnose-gate.err
