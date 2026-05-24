# スキル: 現在機能のレビュー

**REVIEW** ループで、`review_plan.md` の **## In Progress** が `- [~] (review) <title>` のときに使う。

## 入力

1. [`.ralph/review_plan.md`](../review_plan.md) のアクティブ行（Scope, Plan）
2. あれば紐づく [`.ralph/plans/<slug>.md`](../plans/)
3. [`.ralph/reviews/_template.md`](../reviews/_template.md)
4. [`.ralph/docs/ecc-surface.md`](../docs/ecc-surface.md) の REVIEW 面

## 検証（Flutter）

リポルートから実行（[`.ralph/AGENT.md`](../AGENT.md)）:

| 段階 | コマンド | ECC 参照 |
| ---- | -------- | -------- |
| Lint | `make lint` | verification-loop Phase 3 |
| Test | `make test` | verification-loop Phase 4 |
| ビルド健全性 | レビュー前に `make lint` がクリーン | `~/.claude/commands/flutter-build.md` |

チェックリストは `~/.claude/commands/flutter-review.md`（flutter-reviewer の観点）:

- Architecture / Riverpod / sealed state
- Security（秘密、auth）→ `~/.claude/rules/ecc/dart/security.md`、スコープに auth/決済があれば `security-review`
- 新挙動のテスト
- 該当すれば a11y / パフォーマンス

## 文書

- `reviews/YYYY-MM-DD-<slug>.md` は **日本語** で記述（[PROMPT.md](../PROMPT.md) の「言語と文書」）
- `_template.md` の見出し構造は維持

## 手順

1. **Scope** 内のファイルをすべて Read（Glob + Read）
2. 実行コマンドと結果をレビュー成果物に記録
3. `_template.md` から `reviews/YYYY-MM-DD-<slug>.md` を作成
4. CRITICAL/HIGH ごとに `fix_plan.md` に `[ ]` タスクを追加:
   ```markdown
   - [ ] Fix: <短いタイトル>
     - Plan: .ralph/plans/<slug>.md
     - Why: Review finding <severity>
     - Scope: ...
     - Acceptance: ...
   ```
5. アーキテクチャ上の争点は plan に **Human Decision**（`Status: pending`, plan `status: blocked`）、`ralph-decisions-index.sh` を実行
6. review_plan のタスクを `[x]` にし、レビューファイルへリンク
7. review_plan の **## In Progress** を `- (none)` に戻す

## 禁止

- 明示指示がない限り同じループでコード修正しない（監査のみ）
- ユーザ依頼なしに commit しない

## ステータスブロック

`WORK_TYPE: REVIEW`, `EXIT_SIGNAL: false`
