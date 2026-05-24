# スキル: backlog から plan を作成

**PLANNING** ループで、work-select が `PLAN|<backlog タイトル>` を返し、In Progress が `- [~] (plan) Create plan for …` のときに使う。

人間は fix_plan に `(plan)` 行を**事前に作らない**。エージェントが In Progress を設定しタスクを追加する。

## 入力

1. work-select の backlog 行（または [`.ralph/backlog.md`](../backlog.md) の最初の `[ ]`）
2. [`.ralph/knowledge/architecture.md`](../knowledge/architecture.md)
3. [`.ralph/docs/plans.md`](../docs/plans.md) と [`.ralph/plans/_template.md`](../plans/_template.md)
4. [`.ralph/docs/ecc-surface.md`](../docs/ecc-surface.md) の PLANNING 面:
   - `~/.claude/skills/ecc/blueprint/SKILL.md` — ステップ分解、依存、検証
   - `~/.claude/skills/ecc/product-capability/SKILL.md` — 制約・不変条件
   - `~/.claude/skills/ecc/dart-flutter-patterns/SKILL.md` — Feature First + Clean Arch + Riverpod

## 手順

1. `_template.md` をコピー → `plans/<slug>.md`（slug は backlog または kebab-case タイトル）
2. **Implementation Plan** を記入（goal, architecture, files, acceptance）
3. コードベースから推測できない点は **Human Decisions** に列挙:
   - 各未決定: `Status: pending`, Options A/B, Recommendation
   - 未決定が 1 件でもあればメタデータ `status: blocked`、なければ `ready`
4. **Task Breakdown**（1 ループ 1 タスク、Why / Scope / Acceptance）
5. それらを `fix_plan.md` の **High** または **Medium** に追加:
   ```markdown
   - Plan: .ralph/plans/<slug>.md
   ```
6. 計画が完了した backlog 項目を `[x]` に
7. 実行: `bash .ralph/scripts/ralph-decisions-index.sh`
8. fix_plan の **## In Progress** を `- (none)` に戻す
9. plan が `blocked` かつ work-select が `HALT|…` なら `STATUS: BLOCKED`, `EXIT_SIGNAL: true` — 人間が `make ralph` で対話解消

## 文書

- `plans/<slug>.md` の本文は **日本語**（[PROMPT.md](../PROMPT.md) の「言語と文書」）
- `_template.md` の構造・機械語（`status:`, `Status: pending` 等）はそのまま

## 禁止

- このループでプロダクトコードを実装しない（plan への記述以外で `lib/` を変えない）
- 人間の選択を推測しない — 未決定判断を使う
- decisions-index スクリプトをスキップしない

## ステータスブロック

`WORK_TYPE: PLANNING`, `EXIT_SIGNAL: false`（backlog が空で計画対象もない場合を除く）。
