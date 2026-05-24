#!/usr/bin/env bash
# Plan 紐づき fix_plan タスクがすべて完了したら review_plan.md に (review) を追加する。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
FIX_PLAN="${ROOT}/.ralph/fix_plan.md"
REVIEW_PLAN="${ROOT}/.ralph/review_plan.md"
PLANS_DIR="${ROOT}/.ralph/plans"

cd "$ROOT"

[[ -f "$FIX_PLAN" && -f "$REVIEW_PLAN" ]] || exit 0

# Plan path を「タスクブロック」単位で集計する。
# タスクブロック = `- [ ]` / `- [x]` で始まる行 + 次のトップレベルタスク行までの
# サブバレット。ブロック内のいずれかの行が plan path を含んでいれば、その plan に
# 属するタスクとして open/done を 1 カウントする。
# 出力: "<open_count> <done_count>"
plan_block_counts() {
  local plan_rel="$1"
  awk -v plan_str="$plan_rel" '
    function flush() {
      if (in_block && has_plan) {
        if (state == "open") open_count++
        else if (state == "done") done_count++
      }
      in_block = 0
      has_plan = 0
      state = ""
    }
    BEGIN {
      sec = 0
      open_count = 0
      done_count = 0
      in_block = 0
      has_plan = 0
      state = ""
    }
    /^## High Priority|^## Medium Priority|^## Low Priority/ {
      flush(); sec = 1; next
    }
    /^## / {
      flush(); sec = 0; next
    }
    sec && /^- \[[ x~]\]/ {
      flush()
      in_block = 1
      # `- [x]` のみ done。`- [ ]` と `- [~]` (In Progress) は open 扱い。
      if ($0 ~ /^- \[x\]/) state = "done"
      else state = "open"
      if (index($0, plan_str) > 0) has_plan = 1
      next
    }
    sec && in_block {
      if (index($0, plan_str) > 0) has_plan = 1
      next
    }
    END { flush(); print open_count, done_count }
  ' "$FIX_PLAN"
}

review_queued() {
  local slug="$1"
  grep -qE "\(review\).*${slug}|Plan:.*plans/${slug}\\.md" "$REVIEW_PLAN" 2>/dev/null
}

# 注: append_review は awk -v 経由で複数行文字列を渡さない。BSD awk (macOS) は
# -v 値内の改行を許容しないため、ここでは pure-bash で行単位に挿入する。
append_review() {
  local slug="$1" plan_rel="$2"
  local title
  title="$(grep -m1 '^# Plan:' "${ROOT}/${plan_rel}" 2>/dev/null | sed 's/^# Plan: //' || echo "$slug")"
  local date_str
  date_str="$(date +%Y-%m-%d)"

  local use_after=0
  if grep -q '^<!-- (none) -->' "$REVIEW_PLAN" 2>/dev/null; then
    use_after=1   # `## To Review` 行の直後に挿入
  fi              # それ以外は `## High Priority` 行の直前に挿入

  local tmp="${REVIEW_PLAN}.tmp"
  : >"$tmp"

  emit_block() {
    cat <<EOF >>"$tmp"

- [ ] (review) ${title} 実装後レビュー
  - Scope: .ralph/plans/${slug}.md の Implementation Plan ファイル表を参照
  - Plan: .ralph/plans/${slug}.md
  - Acceptance: reviews/YYYY-MM-DD-${slug}.md を作成。CRITICAL/HIGH の指摘は fix_plan タスク化
  - Queued-by: ralph-queue-reviews.sh on ${date_str}
EOF
  }

  local inserted=0 line
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$inserted" -eq 0 && "$use_after" -eq 0 && "$line" == "## High Priority" ]]; then
      emit_block
      inserted=1
    fi
    printf '%s\n' "$line" >>"$tmp"
    if [[ "$inserted" -eq 0 && "$use_after" -eq 1 && "$line" == "## To Review" ]]; then
      emit_block
      inserted=1
    fi
  done <"$REVIEW_PLAN"

  mv "$tmp" "$REVIEW_PLAN"
  echo "レビューをキューに追加: ${slug}"
}

queued=0
if [[ -d "$PLANS_DIR" ]]; then
  while IFS= read -r -d '' plan; do
    base="$(basename "$plan")"
    [[ "$base" == "_template.md" ]] && continue
    slug="${base%.md}"
    rel=".ralph/plans/${base}"
    counts="$(plan_block_counts "$rel")"
    open_count="${counts%% *}"
    done_count="${counts##* }"
    # 開いている [ ] ブロックが 1 件でもあればキューしない
    [[ "$open_count" -eq 0 ]] || continue
    # 完了済みブロックが 1 件もなければそもそも紐づくタスクが無い → スキップ
    [[ "$done_count" -gt 0 ]] || continue
    review_queued "$slug" && continue
    append_review "$slug" "$rel"
    queued=$((queued + 1))
  done < <(find "$PLANS_DIR" -maxdepth 1 -name '*.md' -print0 2>/dev/null | sort -z)
fi

[[ "$queued" -eq 0 ]] && exit 0
echo "ralph-queue-reviews: レビュータスクを ${queued} 件追加しました"
