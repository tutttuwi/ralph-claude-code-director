# 実装計画（`.ralph/plans/`）

複数ループにまたがる機能の詳細計画。タスク台帳は引き続き `fix_plan.md`。各実装タスクは必要に応じて 1 つの plan ファイルを参照します。

## いつ plan を作るか

| 入力 | 入口 | ループタスク |
| ---- | ---- | ------------ |
| 粗い機能 | `.ralph/backlog.md` | fix_plan In Progress に `(plan) Create plan for <機能>` |
| 1 行の曖昧な要望 | `fix_plan.md` → **## To Refine** | `(refine)` または `(plan)` |

## plan ファイルのライフサイクル

```mermaid
stateDiagram-v2
  draft --> blocked: 未決定の Human Decision
  blocked --> ready: Chosen がすべて埋まった
  draft --> ready: 判断不要
  ready --> blocked: レビューで新 Decision 追加
```

1. [`plans/_template.md`](../plans/_template.md) をコピー → `plans/<slug>.md`
2. **Human Decisions** を記入 — 不確実な点は `Status: pending` と選択肢
3. 未決定がある間はメタデータ `status: blocked`、なければ `ready`
4. **Task Breakdown** を `fix_plan.md` に追加（`- Plan: .ralph/plans/<slug>.md`）
5. `.ralph/scripts/ralph-decisions-index.sh` で未決定一覧を更新

## Human Decisions

人間は対話リゾルバ（推奨）または plan ファイルの手編集で解消します。

### 対話（推奨）

```bash
make ralph-decisions          # 索引を更新
make ralph-decisions-resolve  # 未決定を 1, 2, … で選択 (TTY 必須)
make ralph-gate
```

リゾルバは `Status`・`Chosen`・plan の `status: ready|blocked` を自動更新します。

### 手編集

```markdown
### D1: Session storage approach?

- Status: decided
- Chosen: A
```

その後:

```bash
make ralph-decisions
make ralph-gate
```

## 実装前のゲート

`ralph-gate.sh` は、次の `fix_plan` タスクが `blocked` の plan に紐づく、または未決定判断がある場合にループを遮断します。詳細は [operations.md](./operations.md)。

## エージェントスキル

計画ループの手順: [`.ralph/skills/plan-from-backlog.md`](../skills/plan-from-backlog.md)

## 関連

- [fix_plan.md](./fix_plan.md) — タスク台帳
- [backlog.md](../backlog.md) — 粗い機能リスト
- [decisions-pending.md](../decisions-pending.md) — 未決定の集約一覧（自動生成）
- [ecc-surface.md](./ecc-surface.md) — ループ種別ごとの ECC 参照
