#!/usr/bin/env bash
# exit 0 = 実装続行可。exit 2 = 紐づく plan に未決定の人間判断がありゲート遮断。
# RALPH_GATE_TASK_TITLE=<title> を指定すると、そのタスクだけを判定する（work-select 用）。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RALPH="${ROOT}/.ralph"
FIX_PLAN="${RALPH}/fix_plan.md"

cd "$ROOT"

if [[ ! -f "$FIX_PLAN" ]]; then
  echo "ralph-gate: ${FIX_PLAN} がありません" >&2
  exit 1
fi

task_title=""
task_block=""
use_in_progress=0

if [[ -n "${RALPH_GATE_TASK_TITLE:-}" ]]; then
  task_title="$RALPH_GATE_TASK_TITLE"
  # index() でリテラル比較（タイトルに () / [] 等の正規表現特殊文字が含まれても安全）
  task_block="$(awk -v title="$task_title" '
    /^- \[[~ xX]\]/ && index($0, title) > 0 { print; grab=1; next }
    grab && /^  - / { print; next }
    grab && /^- \[/ { exit }
    grab && /^## / { exit }
  ' "$FIX_PLAN")"
  if [[ -z "$task_block" ]]; then
    echo "ralph-gate: タスクが見つかりません: ${task_title}" >&2
    exit 1
  fi
else
  # In Progress が未チェックの実装タスク（[~] で plan/refine/review 以外）ならそれを優先
  in_progress="$(awk '
    /^## In Progress/ { ip=1; next }
    ip && /^## / { ip=0 }
    ip && /^- \[[~ ]\] / {
      line=$0
      sub(/^- \[[~ ]\] /, "", line)
      print line
      exit
    }
  ' "$FIX_PLAN" | head -1)"

  if [[ -n "$in_progress" && "$in_progress" != "(none)" ]]; then
    case "$in_progress" in
      "(plan)"* | "(refine)"* | "(review)"*) ;;
      *)
        task_title="$in_progress"
        use_in_progress=1
        ;;
    esac
  fi

  if [[ "$use_in_progress" -eq 0 ]]; then
    # 優先度順の次の未チェックタスク（メタセクションはスキップ）
    task_block="$(awk '
      BEGIN { sec=0 }
      /^## High Priority/ { sec=1; next }
      /^## Medium Priority/ { sec=2; next }
      /^## Low Priority/ { sec=3; next }
      /^## / { if (sec>0) sec=-1 }
      sec>0 && /^- \[ \] / {
        print $0
        found=1
        block=$0
        while ((getline line) > 0) {
          if (line ~ /^- \[/ || line ~ /^## /) break
          block=block "\n" line
        }
        print block
        exit
      }
    ' "$FIX_PLAN")"
    task_title="$(echo "$task_block" | head -1 | sed 's/^- \[ \] //')"
  fi

  if [[ "$use_in_progress" -eq 1 ]]; then
    # index() でリテラル比較（タイトルに正規表現特殊文字が含まれても安全）
    task_block="$(awk -v title="$task_title" '
      /^- \[[~ ]\]/ && index($0, title) > 0 { print; grab=1; next }
      grab && /^  - / { print; next }
      grab && /^- \[/ { exit }
      grab && /^## / { exit }
    ' "$FIX_PLAN")"
  fi
fi

if [[ -z "$task_title" ]]; then
  echo "ralph-gate: 実装タスクはキューにありません（OK）"
  exit 0
fi

# 計画・レビュータスクは実装ゲートの対象外
case "$task_title" in
  "(plan)"* | "(refine)"* | "(review)"*)
    echo "ralph-gate: 次のタスクは計画/レビュー — OK (${task_title})"
    exit 0
    ;;
esac

plan_path="$(echo "$task_block" | sed -n 's/^[[:space:]]*- Plan:[[:space:]]*//p' | head -1 | tr -d '\r')"
if [[ -z "$plan_path" ]]; then
  echo "ralph-gate: タスクに Plan リンクなし — OK"
  echo "  タスク: ${task_title}"
  exit 0
fi

# plan ファイルを解決
if [[ "$plan_path" != /* ]]; then
  plan_file="${ROOT}/${plan_path#./}"
else
  plan_file="$plan_path"
fi

if [[ ! -f "$plan_file" ]]; then
  echo "ralph-gate: Plan ファイルが見つかりません: ${plan_path}" >&2
  exit 1
fi

plan_status="$(grep -E '^- status:' "$plan_file" 2>/dev/null | head -1 | sed 's/^- status:[[:space:]]*//' | tr -d '\r' || true)"
plan_status="${plan_status:-unknown}"

pending_count="$(awk '
  function flush() {
    if (in_d && st ~ /pending/) c++
    in_d=0; st=""
  }
  /^### D[0-9]+:/ { flush(); in_d=1; next }
  in_d && /^- [Ss]tatus:/ {
    st=tolower($0)
    sub(/^- [Ss]tatus:[[:space:]]*/, "", st)
    next
  }
  in_d && /^## / { flush(); next }
  END { flush(); print c+0 }
' "$plan_file")"

if [[ "$plan_status" == "blocked" || "$pending_count" -gt 0 ]]; then
  echo "ralph-gate: 遮断 — 人間の判断が必要です"
  echo "  タスク: ${task_title}"
  echo "  Plan: ${plan_path} (status: ${plan_status}, 未決定: ${pending_count} 件)"
  echo "  参照: .ralph/decisions-pending.md"
  echo "  対処: plan の Chosen: を記入し、判断の Status: decided、plan の status: ready にする"
  exit 2
fi

echo "ralph-gate: OK"
echo "  タスク: ${task_title}"
echo "  Plan: ${plan_path} (status: ${plan_status})"
exit 0
