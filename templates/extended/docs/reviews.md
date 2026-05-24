# レビュー（`.ralph/reviews/` + `review_plan.md`）

実装台帳 `fix_plan.md` とは別の、実装後レビューパスです。

## ファイル

| ファイル | 役割 |
| -------- | ---- |
| `review_plan.md` | レビュータスクキュー（In Progress / Priority） |
| `reviews/YYYY-MM-DD-<slug>.md` | 人間向けレビュー成果物 |
| `reviews/_template.md` | 新規レビューのコピー元 |

## ワークフロー

1. ある plan の `fix_plan` タスクがすべて `[x]` になると、`ralph-queue-reviews.sh` が `review_plan.md` に `(review)` を追加（自動）
2. `ralph-work-select.sh` がレビューを選び、エージェントが **## In Progress** を設定
3. 1 ループ: [`.ralph/skills/review-current-feature.md`](../skills/review-current-feature.md) に従う
4. `_template.md` から `reviews/YYYY-MM-DD-<slug>.md` を作成
5. CRITICAL/HIGH の指摘 → `fix_plan.md` に新しい `[ ]` タスク（機能に紐づくなら `Plan:` 付き）
6. アーキテクチャ上の分岐 → plan に **Human Decisions** を追加（`status: blocked`）

## fix_plan と review_plan

| | fix_plan.md | review_plan.md |
| - | ----------- | -------------- |
| 目的 | コードの構築・修正 | 完了作業の監査 |
| プレフィックス | `(plan)`, `(refine)`, 通常 | `(review)` |
| 成果物 | コード、テスト、ドキュメント | `reviews/*.md` + fix_plan のフォローアップ |

## ECC

レビューループは [ecc-surface.md](./ecc-surface.md) の **REVIEW** 節（`flutter-review`、`verification-loop`、Dart セキュリティルール）を参照します。

## 関連

- [plans.md](./plans.md)
- [fix_plan.md](./fix_plan.md)
- [operations.md](./operations.md)
