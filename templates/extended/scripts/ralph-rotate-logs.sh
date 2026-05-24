#!/usr/bin/env bash
# .ralph/logs 内の N 日より古いログを .ralphrc で指定した退避先へ移動する。
#
# Usage:
#   ralph-rotate-logs.sh           # 退避実行
#   ralph-rotate-logs.sh --dry-run # 移動対象のみ表示
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOG_DIR="${ROOT}/.ralph/logs"
RALPHRC="${ROOT}/.ralphrc"
DRY_RUN=false

usage() {
  cat <<'EOF'
Usage: ralph-rotate-logs.sh [--dry-run]

  .ralphrc の RALPH_LOG_ARCHIVE_DIR / RALPH_LOG_ROTATE_DAYS に従い、
  .ralph/logs 内で更新から N 日超のファイルを退避先へ移動します。

Options:
  --dry-run   移動せず対象ファイルのみ表示
  -h, --help  このヘルプ
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      echo "ralph-rotate-logs: 不明な引数: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ ! -f "$RALPHRC" ]]; then
  echo "ralph-rotate-logs: ${RALPHRC} がありません" >&2
  exit 1
fi

# shellcheck source=/dev/null
source "$RALPHRC"

ARCHIVE_DIR="${RALPH_LOG_ARCHIVE_DIR:-}"
ROTATE_DAYS="${RALPH_LOG_ROTATE_DAYS:-}"

if [[ -z "$ARCHIVE_DIR" ]]; then
  echo "ralph-rotate-logs: RALPH_LOG_ARCHIVE_DIR が .ralphrc に設定されていません" >&2
  exit 1
fi

if [[ -z "$ROTATE_DAYS" ]] || ! [[ "$ROTATE_DAYS" =~ ^[0-9]+$ ]]; then
  echo "ralph-rotate-logs: RALPH_LOG_ROTATE_DAYS は 0 以上の整数で指定してください (現在: ${ROTATE_DAYS:-<未設定>})" >&2
  exit 1
fi

resolve_path() {
  local p="$1"
  if [[ "$p" != /* ]]; then
    p="${ROOT}/${p}"
  fi
  (
    cd "$(dirname "$p")" 2>/dev/null || exit 1
    echo "$(pwd)/$(basename "$p")"
  )
}

ARCHIVE_ABS="$(resolve_path "$ARCHIVE_DIR")"

if [[ ! -d "$LOG_DIR" ]]; then
  echo "ralph-rotate-logs: ログディレクトリがありません: ${LOG_DIR}"
  exit 0
fi

# 退避先がログ配下のとき、退避済みファイルを再スキャンしない
archive_under_logs=false
case "$ARCHIVE_ABS" in
  "${LOG_DIR}" | "${LOG_DIR}/"*)
    archive_under_logs=true
    ;;
esac

mkdir -p "$ARCHIVE_ABS"

moved=0
skipped=0

while IFS= read -r -d '' file; do
  base="$(basename "$file")"

  if [[ "$archive_under_logs" == "true" ]]; then
    case "$file" in
      "${ARCHIVE_ABS}" | "${ARCHIVE_ABS}/"*)
        continue
        ;;
    esac
  fi

  dest="${ARCHIVE_ABS}/${base}"
  if [[ -e "$dest" ]]; then
    mtime_suffix="$(date -r "$file" '+%Y%m%d_%H%M%S' 2>/dev/null || date -r "$file" +%Y%m%d_%H%M%S)"
    name="${base%.*}"
    ext=""
    if [[ "$base" == *.* ]]; then
      name="${base%.*}"
      ext=".${base##*.}"
    fi
    dest="${ARCHIVE_ABS}/${name}_${mtime_suffix}${ext}"
  fi

  if [[ "$DRY_RUN" == "true" ]]; then
    echo "  [dry-run] ${file} -> ${dest}"
    ((moved++)) || true
    continue
  fi

  if mv "$file" "$dest"; then
    echo "  moved: ${base} -> ${dest}"
    ((moved++)) || true
  else
    echo "  skip (mv failed): ${file}" >&2
    ((skipped++)) || true
  fi
done < <(
  find "$LOG_DIR" -type f \
    ! -path "${ARCHIVE_ABS}/*" \
    -mtime "+${ROTATE_DAYS}" \
    -print0 2>/dev/null
)

mode="退避"
[[ "$DRY_RUN" == "true" ]] && mode="対象 (dry-run)"

echo "ralph-rotate-logs: ${mode} ${moved} 件 (更新から ${ROTATE_DAYS} 日超, 退避先: ${ARCHIVE_ABS})"
if [[ "$skipped" -gt 0 ]]; then
  echo "ralph-rotate-logs: スキップ ${skipped} 件" >&2
  exit 1
fi

exit 0
