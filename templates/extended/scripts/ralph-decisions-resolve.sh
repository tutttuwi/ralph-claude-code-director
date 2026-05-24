#!/usr/bin/env bash
# .ralph/plans/*.md の未決定 Human Decision を対話的に解消する。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RALPH="${ROOT}/.ralph"
PLANS_DIR="${RALPH}/plans"
INDEX="${RALPH}/scripts/ralph-decisions-index.sh"

cd "$ROOT"

if [[ ! -d "$PLANS_DIR" ]]; then
  echo "ralph-decisions-resolve: ${PLANS_DIR} がありません" >&2
  exit 1
fi

if [[ ! -t 0 ]]; then
  echo "ralph-decisions-resolve: 対話には TTY が必要です。" >&2
  echo "  ターミナルで実行するか、.ralph/plans/*.md を手編集してください。" >&2
  exit 1
fi

apply_choice() {
  local plan="$1" dec="$2" choice="$3"
  local tmp
  tmp="$(mktemp)"
  awk -v dec="$dec" -v choice="$choice" '
    BEGIN { in_target=0 }
    /^### D[0-9]+:/ {
      id=$0
      sub(/^### /, "", id)
      in_target=(id == dec) ? 1 : 0
      print $0
      next
    }
    in_target && /^- [Ss]tatus:/ {
      print "- Status: decided"
      next
    }
    in_target && /^- [Cc]hosen:/ {
      print "- Chosen: " choice
      next
    }
    /^## / { in_target=0 }
    { print $0 }
  ' "$plan" >"$tmp"
  mv "$tmp" "$plan"
}

sync_plan_status() {
  local plan="$1" tmp pending
  pending="$(awk '
    BEGIN { in_hd=0; in_dec=0; st=""; p=0 }
    /^## Human Decisions/ { in_hd=1; next }
    in_hd && /^## / && !/^### D/ { in_hd=0 }
    in_hd && /^### D[0-9]+:/ {
      if (in_dec && st ~ /pending/) p++
      in_dec=1; st=""
      next
    }
    in_dec && /^- [Ss]tatus:/ {
      st=tolower($0)
      sub(/^- [Ss]tatus:[[:space:]]*/, "", st)
      next
    }
    in_dec && /^## / { if (st ~ /pending/) p++; in_dec=0 }
    END { if (in_dec && st ~ /pending/) p++; print p+0 }
  ' "$plan")"

  tmp="$(mktemp)"
  if [[ "$pending" -eq 0 ]]; then
    awk '/^- status:/ { print "- status: ready"; next } { print }' "$plan" >"$tmp"
  else
    awk '/^- status:/ { print "- status: blocked"; next } { print }' "$plan" >"$tmp"
  fi
  mv "$tmp" "$plan"
}

# plan 内の未決定判断 ID（例: D1 D2）を返す
pending_dec_ids() {
  awk '
    BEGIN { in_hd=0; in_dec=0; st="" }
    /^## Human Decisions/ { in_hd=1; next }
    in_hd && /^## / && !/^### D/ { in_hd=0 }
    in_hd && /^### D[0-9]+:/ {
      if (in_dec && st ~ /pending/) print id
      in_dec=1
      id=$0
      sub(/^### /, "", id)
      st=""
      next
    }
    in_dec && /^- [Ss]tatus:/ {
      st=tolower($0)
      sub(/^- [Ss]tatus:[[:space:]]*/, "", st)
      next
    }
    in_dec && /^## / { if (st ~ /pending/) print id; in_dec=0 }
    END { if (in_dec && st ~ /pending/) print id }
  ' "$1"
}

get_dec_question() {
  awk -v dec="$2" '
    /^### D[0-9]+:/ {
      id=$0
      sub(/^### /, "", id)
      if (id == dec) {
        sub(/^D[0-9]+: /, "", id)
        print id
        exit
      }
    }
  ' "$1"
}

# 選択肢を OPT_LETTERS[] / OPT_LABELS[] に読み込む
load_options() {
  local plan="$1" dec="$2"
  OPT_LETTERS=()
  OPT_LABELS=()
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    if [[ "$line" =~ ^[[:space:]]*-[[:space:]]+([A-Z]):[[:space:]]*(.*)$ ]]; then
      OPT_LETTERS+=("${BASH_REMATCH[1]}")
      OPT_LABELS+=("${BASH_REMATCH[2]}")
    fi
  done < <(awk -v dec="$dec" '
    BEGIN { in_dec=0 }
    /^### D[0-9]+:/ {
      id=$0
      sub(/^### /, "", id)
      in_dec=(id == dec) ? 1 : 0
      next
    }
    in_dec && /^  - [A-Z]:/ { print; next }
    in_dec && /^## / { exit }
    in_dec && /^### D/ { exit }
  ' "$plan")
}

prompt_decision() {
  local plan="$1" dec="$2"
  local rel="${plan#"$ROOT"/}"
  local question
  question="$(get_dec_question "$plan" "$dec")"
  load_options "$plan" "$dec"

  if [[ ${#OPT_LETTERS[@]} -eq 0 ]]; then
    echo "  (A/B 選択肢を解析できません — 選択肢の文字を手入力してください)"
    read -r -p "  ${dec} の選択文字: " choice
    apply_choice "$plan" "$dec" "$choice"
    return 0
  fi

  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "Plan: ${rel}"
  echo "判断: ${dec}"
  echo "質問: ${question}"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

  local i=1
  for idx in "${!OPT_LABELS[@]}"; do
    echo "  ${i}) ${OPT_LETTERS[$idx]}: ${OPT_LABELS[$idx]}"
    ((i++)) || true
  done
  echo "  s) スキップ（pending のまま）"
  echo "  q) リゾルバを終了"
  echo ""

  while true; do
    read -r -p "選択 [1-${#OPT_LABELS[@]}/s/q]: " pick
    case "$pick" in
      q|Q)
        echo "終了しました。未解消の判断は pending のままです。"
        sync_plan_status "$plan"
        "$INDEX"
        exit 0
        ;;
      s|S)
        echo "${dec} をスキップしました。"
        return 1
        ;;
      *)
        if [[ "$pick" =~ ^[0-9]+$ ]] && (( pick >= 1 && pick <= ${#OPT_LABELS[@]} )); then
          local sel=$((pick - 1))
          local letter="${OPT_LETTERS[$sel]}"
          apply_choice "$plan" "$dec" "$letter"
          echo "反映しました: Chosen: ${letter}"
          return 0
        fi
        echo "入力が無効です。もう一度選んでください。"
        ;;
    esac
  done
}

total=0
resolved=0
skipped=0

shopt -s nullglob
plans=("$PLANS_DIR"/*.md)
shopt -u nullglob

if [[ ${#plans[@]} -eq 0 ]]; then
  echo "${PLANS_DIR} に plan ファイルがありません"
  exit 0
fi

# プロンプト前に未決定件数を数える
for plan in ${plans+"${plans[@]}"}; do
  [[ "$(basename "$plan")" == "_template.md" ]] && continue
  while IFS= read -r line; do
    [[ -n "$line" ]] && ((total++)) || true
  done < <(pending_dec_ids "$plan" 2>/dev/null || true)
done

if [[ "$total" -eq 0 ]]; then
  echo "未決定の人間判断はありません。"
  "$INDEX"
  exit 0
fi

echo "未決定 ${total} 件を解消します。操作: 数字=選択, s=スキップ, q=終了"
echo ""

total=0

# bash 3.2 + set -u: 空配列の "${arr[@]}" は unbound になる（ralph-start.sh と同じ）
for plan in ${plans+"${plans[@]}"}; do
  [[ "$(basename "$plan")" == "_template.md" ]] && continue
  decs=()
  while IFS= read -r line; do
    [[ -n "$line" ]] && decs+=("$line")
  done < <(pending_dec_ids "$plan" 2>/dev/null || true)
  for dec in ${decs+"${decs[@]}"}; do
    [[ -z "$dec" ]] && continue
    ((total++)) || true
    if prompt_decision "$plan" "$dec"; then
      ((resolved++)) || true
    else
      ((skipped++)) || true
    fi
  done
  sync_plan_status "$plan"
done

"$INDEX"

echo ""
echo "完了: 解消=${resolved} スキップ=${skipped} 合計=${total}"
if [[ "$resolved" -gt 0 ]]; then
  echo "次: make ralph-gate && ralph"
fi

if [[ "$total" -eq 0 ]]; then
  echo "未決定の人間判断はありません。"
fi
