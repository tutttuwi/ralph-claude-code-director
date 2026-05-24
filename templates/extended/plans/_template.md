# Plan: <機能タイトル>

## Metadata

- slug: <kebab-case>
- status: draft
- source: backlog | refine
- created: YYYY-MM-DD
- updated: YYYY-MM-DD

`status` の値:

- `draft` — 計画中
- `blocked` — Human Decision が 1 件以上 `pending`
- `ready` — 判断がすべて `decided`。実装タスクに進める

## Human Decisions

### D1: <短い質問>

- Status: pending
- Options:
  - A: <選択肢>
  - B: <選択肢>
- Recommendation: A
- Chosen:

<!-- 必要なら D2, D3 を追加。`pending` が 1 件でもあれば status: blocked -->

## Implementation Plan

### Goal（目的）

<成功の定義>

### Architecture（構成）

<レイヤ、feature、provider — `.ralph/knowledge/architecture.md` に整合>

### Files（想定ファイル）

| Path | Action |
| ---- | ------ |
| `lib/features/<feature>/...` | add |

### Dependencies（依存）

<他機能、パッケージ、env 変数名（`env.example` のみから）>

### Acceptance（機能全体の完了条件）

- `make lint` が通る
- `make test` が通る
- <機能固有の確認>

## ECC References

`.ralph/docs/ecc-surface.md` — この機能に関係する PLANNING + DAILY を参照。

## Task Breakdown

以下は `(plan)` ループ完了時に `fix_plan.md` へコピーする。

```markdown
- [ ] <命令形タスクタイトル>
  - Plan: .ralph/plans/<slug>.md
  - Why: <背景>
  - Scope: <含む / 含まない>
  - Acceptance: <検証方法>
  - References: <参照>
```
