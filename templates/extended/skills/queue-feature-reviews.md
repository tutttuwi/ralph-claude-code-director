# スキル: 機能レビューのキュー（エージェント所有）

人間は `review_plan.md` を**編集しない**。エージェントが維持する。

## いつ動くか

- 各ループ開始時（`ralph-work-select.sh` が `ralph-queue-reviews.sh` を呼ぶ）
- ある `Plan: .ralph/plans/<slug>.md` の fix_plan タスクを**最後の** `[x]` にした直後

## `ralph-queue-reviews.sh` の動作

各 `plans/<slug>.md`（`_template.md` 除く）について:

1. その `Plan:` を含む fix_plan タスクがすべて `[x]`
2. `review_plan.md` にその slug の `(review)` がまだない
3. その plan を参照した完了済み fix_plan タスクが 1 件以上ある

→ `review_plan.md` の **## To Review** または **## High Priority** に `(review)` タスクを追加。

## エージェントのフォローアップ

`ralph-work-select.sh` が `REVIEW|<title>` を出力したら:

1. `review_plan.md` の **## In Progress** を `- [~] <title>` に
2. [review-current-feature.md](./review-current-feature.md) に従う
3. **## Completed** でレビューを `[x]` にし、`reviews/YYYY-MM-DD-<slug>.md` へリンク

## 禁止

- 人間にレビュータスクの手動追加を依頼しない
- `lib/` または `test/` に触れた機能で plan タスクがすべて完了したのにレビューをスキップしない
