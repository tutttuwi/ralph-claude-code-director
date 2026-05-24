#!/usr/bin/env bash
# 人間向け入口: 意思決定索引を更新し、未決定があれば対話 resolve してから ralph を起動する。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

echo "==> Ralph 起動 (flutter-template)"

"${ROOT}/.ralph/scripts/ralph-decisions-index.sh"

# RALPH_HEADLESS=1 (Web Director 経由) のときは対話リゾルバを起動しない。
# 未決定があればここで exit 2 して、Web UI 側で承認 → 再起動を促す。
if "${ROOT}/.ralph/scripts/ralph-has-pending.sh"; then
  if [[ "${RALPH_HEADLESS:-0}" == "1" ]]; then
    echo "==> 未決定の人間判断があります (headless mode)。Web UI で承認してから再起動してください。" >&2
    exit 2
  fi
  echo "==> 未決定の人間判断があります — 対話リゾルバを起動します"
  echo "    (q で終了。スキップした項目は次回 make ralph までゲート遮断のまま)"
  "${ROOT}/.ralph/scripts/ralph-decisions-resolve.sh"
else
  echo "==> 未決定の人間判断はありません"
fi

if ! "${ROOT}/.ralph/scripts/ralph-gate.sh"; then
  code=$?
  if [[ "$code" -eq 2 ]]; then
    echo "==> ゲートはまだ遮断されています。残りの判断を解消してから make ralph を実行してください" >&2
    exit 2
  fi
  exit "$code"
fi

echo "==> ralph ループを起動します"

use_monitor=false
ralph_args=()
for arg in "$@"; do
  case "$arg" in
    --monitor | -m)
      use_monitor=true
      ;;
    *)
      ralph_args+=("$arg")
      ;;
  esac
done

if [[ "$use_monitor" == "true" ]]; then
  # bash 3.2 + set -u: 空の "${arr[@]}" は unbound になるため ${arr+"${arr[@]}"} を使う
  exec "${ROOT}/.ralph/scripts/ralph-start-monitor.sh" ${ralph_args+"${ralph_args[@]}"}
fi

if command -v ralph >/dev/null 2>&1; then
  exec ralph ${ralph_args+"${ralph_args[@]}"}
fi

echo "ralph CLI が PATH にありません。先に ralph-claude-code をインストールしてください。" >&2
exit 1
