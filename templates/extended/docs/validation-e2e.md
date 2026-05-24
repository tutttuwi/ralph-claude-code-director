# E2E 検証チェックリスト（plans / ゲート / レビュー）

Ralph 計画ハーネスの手動スモークテスト。最終実行: 2026-05-21。

## 1. plan + ゲート遮断

```bash
make ralph-decisions
# → decisions-pending.md に auth-flow D1 が載る

make ralph-gate
# → exit 2、Chosen が空の間は遮断
```

## 2. 人間の判断

**方法 A — 対話（推奨）:**

```bash
make ralph-decisions-resolve
# 選択肢 A で 1 を選んだあと:
make ralph-gate        # → exit 0、OK
```

**方法 B — 手編集:** `.ralph/plans/auth-flow.md` を編集（`Chosen:`, `Status: decided`, `status: ready`）してから `make ralph-decisions && make ralph-gate`。

## 3. 実装（エージェントループ）

`fix_plan.md` の In Progress を `[~] Add auth domain layer ...` にし `ralph` を実行 — ゲートが通ればプロダクトコードを変更可。

## 4. レビュー

`review_plan.md` に追加:

```markdown
- [ ] (review) Auth flow skeleton post-implementation review
  - Scope: lib/features/auth/
  - Plan: .ralph/plans/auth-flow.md
```

レビューを In Progress にし、エージェントは `skills/review-current-feature.md` → `reviews/YYYY-MM-DD-auth-flow.md`。

## サンプル成果物

- Plan: [plans/auth-flow.md](../plans/auth-flow.md)（検証用フィクスチャ。ゲート再テスト時は `status: blocked` に戻す）
