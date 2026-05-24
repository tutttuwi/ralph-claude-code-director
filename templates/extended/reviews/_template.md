# Review: <機能タイトル>

## Metadata

- date: YYYY-MM-DD
- slug: <kebab-case>
- plan: .ralph/plans/<slug>.md
- reviewer: agent | human
- scope: <レビューしたパス>

## Summary（要約）

<2〜3 文>

## Commands run（実行コマンド）

| Command | Result |
| ------- | ------ |
| `make lint` | PASS / FAIL |
| `make test` | PASS / FAIL |

## Findings（指摘）

### CRITICAL

<!-- なし -->

### HIGH

<!-- なし -->

### MEDIUM

<!-- なし -->

### LOW

<!-- なし -->

## Decisions required（必要な人間判断）

アーキテクチャ上の争点。各項目をリンク先 plan の **Human Decisions** に `Status: pending` で追加し、plan を `status: blocked` にする。

| ID | 質問 | Recommendation |
| -- | ---- | -------------- |
|    |      |                |

## fix_plan tasks added（追加した fix_plan タスク）

このレビューから `fix_plan.md` に追加したタスク:

- [ ] <タスクタイトル> — severity HIGH、上記 finding 参照
