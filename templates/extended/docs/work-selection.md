# 作業選択（エージェント向けオーケストレーション）

人間が編集するのは [backlog.md](../backlog.md) **のみ**。エージェントが所有するのは [fix_plan.md](../fix_plan.md) と [review_plan.md](../review_plan.md) です。

## 各ループの冒頭（他の作業より先）

```bash
bash .ralph/scripts/ralph-work-select.sh
```

出力（1 行）:

| プレフィックス | 意味 | エージェントの動作 |
| -------------- | ---- | ------------------ |
| `REVIEW\|title` | レビュータスクあり | `review_plan` の In Progress を `[~] title` にし、レビュースキルを実行 |
| `CONTINUE\|title` | fix_plan が In Progress 中 | そのタスクを継続（人間判断待ちの実装タスクは選ばれない） |
| `PLAN\|title` | backlog または fix_plan の `(plan)` / `(refine)` | In Progress を `[~] …` にし plan-from-backlog 等を実行 |
| `IMPL\|title` | ゲート通過可能な実装タスク | fix_plan の In Progress を `[~] title` にし実装 |
| `HALT\|msg` | 人間判断待ち・Agent 単独作業なし | `STATUS: BLOCKED`, `EXIT_SIGNAL: true`。プロダクトコードは変更しない |
| `IDLE\|msg` | キューに作業なし | アイドル報告。本当に完了なら `EXIT_SIGNAL: true` |

`HALT` の例: `未決定の人間判断があり、Agent 単独で進められる作業がありません。make ralph で対話的に解消してください`

## 優先順位

1. アクティブまたはキュー済みの **review**
2. **fix_plan In Progress** の継続（`(plan)` / `(refine)`、またはゲート通過可能な実装）
3. fix_plan の未チェック **`(plan)` / `(refine)`**
4. ゲート通過可能な次の **実装**タスク（blocked plan のタスクはスキップ）
5. backlog の次機能の **plan**
6. **HALT**（未決定の人間判断あり・上記いずれもなし）/ **Idle**

`ralph-should-halt.sh` は `HALT` と同条件で、Ralph ループが Claude 呼び出し前に中断する。

## 人間の起動

```bash
make ralph              # または: make ralph RALPH_ARGS="--monitor"
```

[ralph-start.sh](../scripts/ralph-start.sh) は未決定の人間判断があれば `ralph-decisions-resolve` を実行してから `ralph` を起動します。
