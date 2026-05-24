#!/usr/bin/env bash
# プロジェクト用 tmux ダッシュボード: 左=ralph ループ、右上=ストリーム要約、右下=ralph-monitor。
# upstream の ralph --monitor 右上（生 live.log）を整形ストリーム要約に置き換える。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

if ! command -v tmux >/dev/null 2>&1; then
  echo "ralph-start-monitor: tmux が必要です (brew install tmux)" >&2
  exit 1
fi

if ! command -v jq >/dev/null 2>&1; then
  echo "ralph-start-monitor: jq が必要です (brew install jq)" >&2
  exit 1
fi

ralph_home="${RALPH_HOME:-$HOME/.ralph}"
session_name="ralph-$(date +%s)"
project_dir="$ROOT"
summary_watch="$project_dir/.ralph/scripts/ralph-stream-summary.sh"
live_summary="$project_dir/.ralph/live-summary.log"

get_tmux_base_index() {
  local base_index
  base_index=$(tmux show-options -gv base-index 2>/dev/null)
  echo "${base_index:-0}"
}

base_win=$(get_tmux_base_index)

echo "==> tmux モニタを起動します（右上=ストリーム要約）"

echo "=== Ralph ストリーム要約 — 最初のループを待機中 ===" >"$live_summary"

tmux new-session -d -s "$session_name" -c "$project_dir"
tmux split-window -h -t "$session_name" -c "$project_dir"
tmux split-window -v -t "$session_name:${base_win}.1" -c "$project_dir"

# 右上: 整形済みストリームタイムライン（生 live.log ではない）
tmux send-keys -t "$session_name:${base_win}.1" \
  "bash '$summary_watch' --follow" Enter

if command -v ralph-monitor >/dev/null 2>&1; then
  tmux send-keys -t "$session_name:${base_win}.2" "ralph-monitor" Enter
else
  tmux send-keys -t "$session_name:${base_win}.2" \
    "bash '$ralph_home/ralph_monitor.sh'" Enter
fi

if command -v ralph >/dev/null 2>&1; then
  ralph_bin="ralph"
else
  ralph_bin="bash '$ralph_home/ralph_loop.sh'"
fi

# --live / --monitor は渡さない: 左=ralph 状態、右上=ストリーム要約
ralph_args=()
for arg in "$@"; do
  case "$arg" in
    --monitor | -m | --live | -l) ;;
    *) ralph_args+=("$arg") ;;
  esac
done

ralph_args_quoted=""
if ((${#ralph_args[@]} > 0)); then
  for arg in "${ralph_args[@]}"; do
    ralph_args_quoted+=" $(printf '%q' "$arg")"
  done
fi

tmux send-keys -t "$session_name:${base_win}.0" \
  "${ralph_bin}${ralph_args_quoted}; tmux kill-session -t $session_name 2>/dev/null" Enter

tmux select-pane -t "$session_name:${base_win}.0"
tmux select-pane -t "$session_name:${base_win}.0" -T "Ralph Loop"
tmux select-pane -t "$session_name:${base_win}.1" -T "Stream Summary"
tmux select-pane -t "$session_name:${base_win}.2" -T "Status"
tmux rename-window -t "$session_name:${base_win}" "Ralph: Loop | Summary | Status"

echo "  左:           ralph ループ（--live の重複なし）"
echo "  右上:         ストリーム要約（整形 tail -f）"
echo "  右下:         ralph-monitor"
echo "  デタッチ:     Ctrl+B のあと D"

tmux attach-session -t "$session_name"
