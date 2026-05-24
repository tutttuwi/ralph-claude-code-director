# Ralph レビュー計画

**エージェントが維持** — 人間はこのファイルを編集しない。

`Plan:` に紐づく fix_plan タスクがすべて `[x]` になると、`ralph-queue-reviews.sh` がここにレビューをキューする。
1 ループ 1 レビュー（`(review)` プレフィックス）。

ルール: [.ralph/docs/reviews.md](./docs/reviews.md)

## In Progress

同時に 1 件だけ。ループ開始時に `- [~] (review) <タイトル>` を設定する。

- (none)

## To Review

エージェントが追加する `(review)` タスク（形式は `reviews/_template.md` 参照）。

<!-- (none) -->

## High Priority

<!-- (none) -->

## Medium Priority

<!-- (none) -->

## Completed

<!-- Example (remove when first review completes):
- [x] (review) <feature title> — YYYY-MM-DD
  - Plan: .ralph/plans/<slug>.md
  - Result: .ralph/reviews/YYYY-MM-DD-<slug>.md
  - Verdict: <summary>
  - Checks: <lint/test commands> PASS
-->

## Notes

- `fix_plan.md` と対: Plan 紐づき実装タスクがすべて `[x]` ならここにキューする。
- 成果物は `.ralph/reviews/YYYY-MM-DD-<slug>.md`
