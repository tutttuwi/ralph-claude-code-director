# fix_plan.md の運用ルール

`/.ralph/fix_plan.md` はループのタスク台帳。エージェント・人間の双方が同じファイルを編集する。

エージェント向け: タスク着手前にこのファイルを Read し、必ず `## In Progress` を更新してから実装に入ること。

---

## セクション構成（上から順）

| セクション | 目的 | 編集者 |
|-----------|------|--------|
| `## In Progress` | 現在 1 件だけ作業中のタスクを明示 | エージェント（毎ループ） |
| `## To Refine` | 粗い要望・1 ループでは終わらないアイデア | 人間・エージェント |
| `## High Priority` | 着手予定のタスク | 双方 |
| `## Medium Priority` | 重要だが急がない | 双方 |
| `## Low Priority` | 後回しでよい | 双方 |
| `## Completed` | 数スプリント前までの完了履歴 | エージェント |
| `## Notes` | 永続的な前提（短く） | 人間 |

> 過去の長い完了履歴は `.ralph/archive/fix_plan-YYYY-Qn.md` に分離する（後述）。

---

## `## In Progress` のルール

```markdown
## In Progress

- [~] <fix_plan に存在するタスク行のタイトルをそのままコピー>
```

- **常に 1 行のみ**（並列禁止）
- 何もしていない時は `- (none)`
- マーカー `[~]` は「進行中」を意味する Ralph 独自記法
- `status.json.current_task` と `ralph-monitor` に反映される（`~/.ralph/lib/fix_plan_task.sh`）

ループ末尾の `RALPH_STATUS` ブロックの `CURRENT_TASK:` も同じタイトルにする（[PROMPT.md](../PROMPT.md) 参照）。

---

## 新しいタスクの追加テンプレ

タスクは「**1 ループで完了できる粒度**」まで分割してから `## High/Medium/Low Priority` に追加する。

```markdown
- [ ] <Imperative title — 1 行で結果が分かる>
  - Plan: .ralph/plans/<slug>.md   # plan / backlog 由来のタスクでは必須
  - Why: <背景・なぜ必要か>
  - Scope: <含む / 含まない>
  - Acceptance: <完了判定（例: `make test` 通過、ドキュメント追記、テスト件数）>
  - References: <docs/ や .ralph/knowledge/ の関連リンク>
```

例:

```markdown
- [ ] Add `core/auth/` skeleton with sealed AuthState
  - Why: 認証 feature の土台を作り、後続 feature の依存を解く
  - Scope: 含む = AuthState/AuthRepository インターフェイス、NoOp 実装、Provider。含まない = 画面、Firebase 連携
  - Acceptance: `fvm flutter test` が通る / `app_router.dart` から参照可能
  - References: docs/architecture.md, .ralph/knowledge/architecture.md
```

---

## 粗い要望 → タスクへの具体化（plan-then-do）

「やりたいけど詳細未定」の依頼は、いきなり High Priority に入れない。次の 2 ステップを踏む。

```mermaid
flowchart LR
  backlog["backlog.md 粗機能"] --> planLoop["(plan) ループ"]
  raw["一言要望"] --> refine[## To Refine]
  refine --> planLoop
  planLoop --> planFile[".ralph/plans/slug.md<br/>+ Human Decisions"]
  planFile --> gate{ralph-gate.sh}
  gate -->|blocked| human[人間が Chosen を記入]
  human --> gate
  gate -->|ready| impl[実装タスク In Progress]
```

詳細: [plans.md](./plans.md)

### 1. `## To Refine` に追記する形式

```markdown
- [ ] (refine) <粗い要望>
  - Goal: <最終的に達成したいこと>
  - Unknowns: <未確定の論点>
  - Owner: <担当者または "agent">
```

### 2. タスク種別

| プレフィックス | 入力 | 手順書 |
| -------------- | ---- | ------ |
| `(refine)` | `## To Refine` | [fix_plan.md](./fix_plan.md) 本節 |
| `(plan)` | [backlog.md](../backlog.md) | [plan-from-backlog.md](../skills/plan-from-backlog.md) |

### 3. 具体化 / 計画ループ

エージェントが `## In Progress` を `- [~] (refine|plan) <title>` に設定し、1 ループで:

- `.ralph/plans/<slug>.md` に詳細計画（**Human Decisions** 含む）を起こす
- 未確定があれば plan の `status: blocked` と decision `Status: pending`
- `bash .ralph/scripts/ralph-decisions-index.sh` を実行
- `## High/Medium Priority` に `- Plan:` 付きタスクを追加
- 元の `(refine)` / `(plan)` 行は `[x]`、`References:` で plan へリンク

### 4. 実装ループとゲート

- ループ開始前: `bash .ralph/scripts/ralph-gate.sh`（[operations.md](./operations.md)）
- `Plan:` に紐づく plan が `blocked` の間は実装しない（`STATUS: BLOCKED`）
- 人間が plan 内 `Chosen:` を埋め、`status: ready` にした後に実装

---

## 完了済みタスクの管理

### 各 Priority セクション内での扱い

- 完了したら `- [x]` に変更し、**実装ノートを子箇条書きで残す**
  - 何を変えたか（ファイル）
  - なぜそうしたか（判断・トレードオフ）
  - 関連 PR / commit
- 子ノートに「再利用できる学び」があれば [.ralph/knowledge/](../knowledge/) に転記する（手順は [knowledge.md](./knowledge.md)）

### アーカイブ条件

以下のいずれかに該当したら `.ralph/archive/` へ移動する。

- 完了から **2 スプリント以上経過**
- Priority セクションが **50 行を超えた**
- 四半期切替時の棚卸し

### アーカイブ手順

```bash
# 例: 2026 年 Q2 をアーカイブ
mkdir -p .ralph/archive
cat > .ralph/archive/fix_plan-2026-Q2.md <<'EOF'
# fix_plan archive 2026 Q2

> Archived from .ralph/fix_plan.md on YYYY-MM-DD.

EOF
# fix_plan.md の該当 [x] 行を切り出して append → 元ファイルから削除
```

> アーカイブはエージェントに任せず、**人間が四半期末に手動で**実施することを推奨。誤削除を避けるため。

---

## 編集時の禁止事項

- `## In Progress` を消さない（`- (none)` で空にする）
- 完了タスクの **既存子ノート**を勝手に短縮・削除しない
- `- [ ]` を `[x]` にするのは「実装+受け入れ基準満足」が確認できた後のみ
- 「TODO だけ追加しておく」目的でも、Why と Acceptance は必ず書く（曖昧タスクは To Refine 行き）
