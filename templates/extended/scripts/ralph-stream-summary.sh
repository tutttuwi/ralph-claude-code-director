#!/usr/bin/env bash
# Claude Code の stream-json (NDJSON) ログを運用者向けに整形する。
#
# 使い方:
#   .ralph/scripts/ralph-stream-summary.sh                    # 最新ログ
#   .ralph/scripts/ralph-stream-summary.sh PATH/to_stream.log
#   .ralph/scripts/ralph-stream-summary.sh --latest
#   .ralph/scripts/ralph-stream-summary.sh --follow           # 増分ログをポーリング
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
# shellcheck source=ralph-stream-summary-lib.sh
source "$(dirname "$0")/ralph-stream-summary-lib.sh"

ralph_stream_summary_require_jq

usage() {
  cat <<'EOF'
使い方:
  ralph-stream-summary.sh [FILE]
  ralph-stream-summary.sh --latest
  ralph-stream-summary.sh --follow

Ralph の Claude stream-json ログを短いタイムラインに整形します（ツール呼び出し・結果・レート制限）。
EOF
}

mode=file
file=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h | --help)
      usage
      exit 0
      ;;
    --latest)
      mode=latest
      shift
      ;;
    --follow)
      mode=follow
      shift
      ;;
    --)
      shift
      break
      ;;
    -*)
      echo "不明なオプション: $1" >&2
      usage >&2
      exit 1
      ;;
    *)
      file=$1
      mode=file
      shift
      ;;
  esac
done

if [[ "$mode" == "latest" ]]; then
  file=$(ralph_stream_summary_pick_latest_log "$ROOT" || true)
  if [[ -z "$file" || ! -f "$file" ]]; then
    echo "ralph-stream-summary: .ralph/logs/ にストリームログがありません" >&2
    exit 1
  fi
  ralph_stream_summary_format_file "$file"
  exit 0
fi

if [[ "$mode" == "file" ]]; then
  if [[ -z "$file" ]]; then
    file=$(ralph_stream_summary_pick_latest_log "$ROOT" || true)
  fi
  if [[ -z "$file" || ! -f "$file" ]]; then
    echo "ralph-stream-summary: .ralph/logs/ にストリームログがありません" >&2
    exit 1
  fi
  ralph_stream_summary_format_file "$file"
  exit 0
fi

# --follow: アクティブログをポーリング（tmux 右上ペイン）
SUMMARY_LOG="$ROOT/.ralph/live-summary.log"
offset=0
current=""

echo "=== ストリーム要約 — Claude の出力を待機中 ===" | tee "$SUMMARY_LOG"

while true; do
  target=$(ralph_stream_summary_pick_active_log "$ROOT" || true)
  if [[ -z "$target" || ! -f "$target" ]]; then
    sleep 1
    continue
  fi

  if [[ "$target" != "$current" ]]; then
    current=$target
    offset=0
    header="── $(basename "$current") ──"
    echo "$header"
    echo "$header" >>"$SUMMARY_LOG"
  fi

  total=$(wc -l <"$current" | tr -d ' ')
  if [[ "$total" -gt "$offset" ]]; then
    tail -n +"$((offset + 1))" "$current" | while IFS= read -r line || [[ -n "$line" ]]; do
      out=$(ralph_stream_summary_format_line "$line")
      if [[ -n "$out" ]]; then
        printf '%s\n' "$out"
        printf '%s\n' "$out" >>"$SUMMARY_LOG"
      fi
    done
    offset=$total
  fi

  sleep 0.5
done
