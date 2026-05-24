#!/usr/bin/env bash
# plans/*.md の Human Decisions から .ralph/decisions-pending.md を再生成する。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RALPH="${ROOT}/.ralph"
OUT="${RALPH}/decisions-pending.md"
PLANS_DIR="${RALPH}/plans"
ROWS="${RALPH}/.decisions-pending.rows.tmp"

cd "$ROOT"
: >"$ROWS"

if [[ -d "$PLANS_DIR" ]]; then
  while IFS= read -r -d '' plan; do
    base="$(basename "$plan")"
    [[ "$base" == "_template.md" ]] && continue
    rel=".ralph/plans/${base}"
    awk -v rel="$rel" '
      BEGIN { in_dec=0; dec_id=""; dec_q=""; dec_opts=""; status="" }
      /^### D[0-9]+:/ {
        if (in_dec && status ~ /pending/) {
          gsub(/\|/, "\\|", dec_q)
          gsub(/\|/, "\\|", dec_opts)
          printf "| %s | %s | %s | %s |\n", rel, dec_id, dec_q, dec_opts
        }
        in_dec=1
        dec_id=$0
        sub(/^### /, "", dec_id)
        dec_q=dec_id
        sub(/^D[0-9]+: /, "", dec_q)
        dec_opts=""
        status=""
        next
      }
      in_dec && /^- Status:/ { status=tolower($0); sub(/^- [Ss]tatus:[[:space:]]*/, "", status); next }
      in_dec && /^  - [AB]:/ {
        line=$0
        sub(/^  - /, "", line)
        if (dec_opts=="") dec_opts=line; else dec_opts=dec_opts " / " line
        next
      }
      in_dec && /^## / && !/^### D/ {
        if (status ~ /pending/) {
          gsub(/\|/, "\\|", dec_q)
          gsub(/\|/, "\\|", dec_opts)
          printf "| %s | %s | %s | %s |\n", rel, dec_id, dec_q, dec_opts
        }
        in_dec=0
      }
      END {
        if (in_dec && status ~ /pending/) {
          gsub(/\|/, "\\|", dec_q)
          gsub(/\|/, "\\|", dec_opts)
          printf "| %s | %s | %s | %s |\n", rel, dec_id, dec_q, dec_opts
        }
      }
    ' "$plan" >>"$ROWS"
  done < <(find "$PLANS_DIR" -maxdepth 1 -name '*.md' -print0 2>/dev/null | sort -z)
fi

{
  echo "# 未決定の人間判断"
  echo ""
  echo "> \`.ralph/scripts/ralph-decisions-index.sh\` により自動生成。手編集しないこと。"
  echo "> リンク先 plan の \`Chosen:\` を記入したあと、このスクリプトを再実行する。"
  echo ""
  echo "| Plan | 判断 ID | 質問 | 選択肢 |"
  echo "| ---- | ------- | ---- | ------ |"
  if [[ -s "$ROWS" ]]; then
    cat "$ROWS"
  else
    echo ""
    echo "_未決定の人間判断はありません_"
  fi
} >"$OUT"

rm -f "$ROWS"
echo "更新しました: ${OUT}"
