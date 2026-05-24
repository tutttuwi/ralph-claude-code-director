#!/usr/bin/env bash
# エージェント向け: 次の作業を 1 行で出力。詳細は .ralph/docs/work-selection.md
# 形式: ACTION|payload（1 行）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RALPH="${ROOT}/.ralph"
FIX="${RALPH}/fix_plan.md"
REVIEW="${RALPH}/review_plan.md"
BACKLOG="${RALPH}/backlog.md"
GATE="${RALPH}/scripts/ralph-gate.sh"

cd "$ROOT"

"${RALPH}/scripts/ralph-queue-reviews.sh" >/dev/null 2>&1 || true

# REVIEW: review_plan の In Progress がアクティブ
if [[ -f "$REVIEW" ]]; then
  ip="$(awk '
    /^## In Progress/ { ip=1; next }
    ip && /^## / { ip=0 }
    ip && /^- \[[~ ]\] \(review\)/ {
      line=$0
      sub(/^- \[[~ ]\] /, "", line)
      print line
      exit
    }
  ' "$REVIEW")"
  if [[ -n "$ip" && "$ip" != "(none)" ]]; then
    echo "REVIEW|${ip}"
    exit 0
  fi

  next_rev="$(awk '
    BEGIN { sec=0; in_code=0 }
    /^```/ { in_code=!in_code; next }
    in_code { next }
    /^## To Review/ { sec=1; next }
    /^## High Priority/ { sec=2; next }
    /^## Medium Priority/ { sec=3; next }
    /^## / { if (sec>0 && sec<4) sec=-1 }
    sec>0 && /^- \[ \] \(review\)/ {
      line=$0
      sub(/^- \[ \] /, "", line)
      print line
      exit
    }
  ' "$REVIEW")"
  if [[ -n "$next_rev" ]]; then
    echo "REVIEW|${next_rev}"
    exit 0
  fi
fi

# fix_plan の In Progress を継続（人間判断待ちの実装タスクはスキップ）
if [[ -f "$FIX" ]]; then
  ip="$(awk '
    /^## In Progress/ { ip=1; next }
    ip && /^## / { ip=0 }
    ip && /^- \[[~ ]\] / {
      line=$0
      sub(/^- \[[~ ]\] /, "", line)
      if (line != "(none)") print line
      exit
    }
  ' "$FIX")"
  if [[ -n "$ip" ]]; then
    case "$ip" in
      "(review)"*) ;;
      "(plan)"* | "(refine)"*)
        echo "CONTINUE|${ip}"
        exit 0
        ;;
      *)
        if RALPH_GATE_TASK_TITLE="$ip" "$GATE" >/dev/null 2>&1; then
          echo "CONTINUE|${ip}"
          exit 0
        fi
        ;;
    esac
  fi
fi

# fix_plan: (plan) / (refine) の未チェック（人間判断不要）
if [[ -f "$FIX" ]]; then
  meta="$(awk '
    BEGIN { sec=0 }
    /^## High Priority/ { sec=1; next }
    /^## Medium Priority/ { sec=2; next }
    /^## Low Priority/ { sec=3; next }
    /^## / { if (sec>0) sec=-1 }
    sec>0 && /^- \[ \] / {
      line=$0
      sub(/^- \[ \] /, "", line)
      if (line ~ /^\(plan\) / || line ~ /^\(refine\) /) {
        print line
        exit
      }
    }
  ' "$FIX")"
  if [[ -n "$meta" ]]; then
    echo "PLAN|${meta}"
    exit 0
  fi
fi

# IMPL: ゲート通過可能な最初の実装タスク（blocked plan はスキップ）
if [[ -f "$FIX" ]]; then
  while IFS= read -r impl; do
    [[ -z "$impl" ]] && continue
    if RALPH_GATE_TASK_TITLE="$impl" "$GATE" >/dev/null 2>&1; then
      echo "IMPL|${impl}"
      exit 0
    fi
  done < <(awk '
    BEGIN { sec=0 }
    /^## High Priority/ { sec=1; next }
    /^## Medium Priority/ { sec=2; next }
    /^## Low Priority/ { sec=3; next }
    /^## / { if (sec>0) sec=-1 }
    sec>0 && /^- \[ \] / {
      line=$0
      sub(/^- \[ \] /, "", line)
      if (line !~ /^\(plan\) / && line !~ /^\(refine\) / && line !~ /^\(review\) /) {
        print line
      }
    }
  ' "$FIX")
fi

# PLAN: backlog の最初の未チェック項目
# コードブロック (``` で囲まれた領域) はテンプレート文書として扱いスキップする。
if [[ -f "$BACKLOG" ]]; then
  bl="$(awk '
    BEGIN { in_code=0; in_f=0 }
    /^```/ { in_code=!in_code; next }
    in_code { next }
    /^## Features/ { in_f=1; next }
    in_f && /^## / { in_f=0 }
    in_f && /^- \[ \] / {
      line=$0
      sub(/^- \[ \] /, "", line)
      print line
      exit
    }
  ' "$BACKLOG")"
  if [[ -n "$bl" ]]; then
    echo "PLAN|${bl}"
    exit 0
  fi
fi

# 人間判断待ちかつ Agent 単独作業なし → ループ中断
if "${RALPH}/scripts/ralph-has-pending.sh" >/dev/null 2>&1; then
  echo "HALT|未決定の人間判断があり、Agent 単独で進められる作業がありません。make ralph で対話的に解消してください"
  exit 0
fi

echo "IDLE|backlog・実装・レビューの作業がありません"
