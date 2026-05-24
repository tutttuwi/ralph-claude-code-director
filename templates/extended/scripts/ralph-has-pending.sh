#!/usr/bin/env bash
# 未決定の Human Decision が 1 件でもあれば exit 0、なければ 1。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PLANS_DIR="${ROOT}/.ralph/plans"

cd "$ROOT"

[[ -d "$PLANS_DIR" ]] || exit 1

while IFS= read -r -d '' plan; do
  [[ "$(basename "$plan")" == "_template.md" ]] && continue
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
    in_hd && /^## / { if (in_dec && st ~ /pending/) p++; in_dec=0 }
    END { if (in_dec && st ~ /pending/) p++; print p+0 }
  ' "$plan")"
  if [[ "$pending" -gt 0 ]]; then
    exit 0
  fi
done < <(find "$PLANS_DIR" -maxdepth 1 -name '*.md' -print0 2>/dev/null)

exit 1
