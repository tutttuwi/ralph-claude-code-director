#!/usr/bin/env bash
# Claude Code の stream-json (NDJSON) ログ整形用の共有ヘルパー。
# shellcheck shell=bash

ralph_stream_summary_require_jq() {
  if ! command -v jq >/dev/null 2>&1; then
    echo "ralph-stream-summary: jq が必要です (brew install jq)" >&2
    return 1
  fi
}

# 注目すべき NDJSON レコードごとに 1 行の人間向け要約
RALPH_STREAM_SUMMARY_JQ='
  if .type == "assistant" then
    (.message.content[]?
     | select(.type == "tool_use")
     | "⚡ " + .name + " "
       + ((.input.file_path // .input.command // .input.description // "-")
          | tostring
          | if length > 120 then .[0:117] + "..." else . end))
  elif .type == "user" then
    (.message.content[]?
     | select(.type == "tool_result")
     | "↩ "
       + (if .is_error == true then "[エラー] " else "" end)
       + ((.content | tostring)
          | if length > 100 then .[0:97] + "..." else . end))
  elif .type == "system" and .subtype == "status" then
    "… 状態=" + (.status // "?")
  elif .type == "system" and .subtype == "init" then
    "● セッション開始 モデル=" + (.model // "?")
  elif .type == "rate_limit_event" then
    "⛔ レート制限 状態=" + (.rate_limit_info.status // "?")
      + " 種別=" + (.rate_limit_info.rateLimitType // "?")
  elif .type == "result" then
    "■ "
      + (.result // "完了")
      + (if .api_error_status then " [HTTP " + (.api_error_status|tostring) + "]" else "" end)
      + (if .total_cost_usd then " コスト=$" + (.total_cost_usd|tostring) else "" end)
      + (if .num_turns then " ターン=" + (.num_turns|tostring) else "" end)
  else
    empty
  end
'

ralph_stream_summary_format_line() {
  local line=$1
  [[ -z "$line" ]] && return 0
  echo "$line" | jq -r "$RALPH_STREAM_SUMMARY_JQ" 2>/dev/null || true
}

ralph_stream_summary_format_file() {
  local file=$1
  local line out
  while IFS= read -r line || [[ -n "$line" ]]; do
    out=$(ralph_stream_summary_format_line "$line")
    if [[ -n "$out" ]]; then
      printf '%s\n' "$out"
    fi
  done <"$file"
}

# --latest 用: 最新の *_stream.log を優先して選択
ralph_stream_summary_pick_latest_log() {
  local root=${1:-.}
  local f

  f=$(ls -t "$root"/.ralph/logs/claude_output_*_stream.log 2>/dev/null | head -1)
  if [[ -n "$f" && -s "$f" ]]; then
    echo "$f"
    return 0
  fi

  for f in $(ls -t "$root"/.ralph/logs/claude_output_*.log 2>/dev/null); do
    [[ "$f" == *"_stream.log" ]] && continue
    if grep -qE '"type"[[:space:]]*:[[:space:]]*"stream_event"' "$f" 2>/dev/null; then
      echo "$f"
      return 0
    fi
  done

  ls -t "$root"/.ralph/logs/claude_output_*.log 2>/dev/null | head -1
}

# --follow 用: 進行中の生 .log を優先、なければ *_stream.log
ralph_stream_summary_pick_active_log() {
  local root=${1:-.}
  local f

  for f in $(ls -t "$root"/.ralph/logs/claude_output_*.log 2>/dev/null); do
    [[ "$f" == *"_stream.log" ]] && continue
    if grep -qE '"type"[[:space:]]*:[[:space:]]*"stream_event"' "$f" 2>/dev/null; then
      echo "$f"
      return 0
    fi
  done

  ralph_stream_summary_pick_latest_log "$root"
}
