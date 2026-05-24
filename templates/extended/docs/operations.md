# 通常運用ガイド

Ralph ループの起動・停止・観測・トラブル対応。

---

## 起動・停止

| 操作 | コマンド |
|------|---------|
| 通常起動（フォアグラウンド） | `ralph` |
| tmux ダッシュボード付き | `make ralph RALPH_ARGS="--monitor"`（右上=ストリーム要約） |
| ストリームログを整形表示 | `make ralph-stream-summary` |
| ステータス確認だけ（別ターミナル） | `ralph-monitor` |
| **ループ停止の原因一覧** | `make ralph-diagnose-halt` |
| サーキットブレーカーリセット | `ralph --reset-circuit` |
| ヘルプ | `ralph --help` |

停止は対象ターミナルで `Ctrl+C`。`ralph --monitor` 起動時は **左ペイン (Ralph Loop)** にフォーカスする。右下の `ralph-monitor` で Ctrl+C を押してもモニターしか止まらない。

### 推奨: 実装ループ前のゲート

計画に未決定の人間判断がある間、実装タスクはスキップする。

```bash
# 推奨（人間の通常入口）— 未決定があれば対話 resolve → ゲート → ralph
make ralph

# ダッシュボード付き
make ralph RALPH_ARGS="--monitor"

# 個別に実行する場合
make ralph-decisions
make ralph-decisions-resolve   # TTY 必須
make ralph-gate
ralph
```

| exit code | 意味 |
|-----------|------|
| 0 | 次の実装タスクに紐づく plan が `ready`（または Plan なし） |
| 2 | **blocked** — `.ralph/decisions-pending.md` を人間が解消 |
| 1 | 設定ミス（fix_plan / plan ファイル欠落） |

補助:

```bash
.ralph/scripts/ralph-status-hint.sh   # gate=open|blocked と pending 件数
cat .ralph/decisions-pending.md
make ralph-decisions-resolve          # 番号選択で Chosen を plan に書き込み
```

`ralph-decisions-resolve` の操作: `1` / `2` … で選択、`s` でスキップ、`q` で中断（未処理は pending のまま）。

エージェントは `PROMPT.md` に従い、ループ開始時に `ralph-work-select.sh` を実行する。`HALT|…` のときは実装せず `STATUS: BLOCKED`, `EXIT_SIGNAL: true` を返す。Ralph ループ本体は `.ralph/scripts/ralph-should-halt.sh` により **Claude 呼び出し前** に同条件で `paused` 停止する（API 節約）。

人間判断待ちの実装タスク（blocked plan 紐づき）は work-select がスキップし、レビュー・計画・ゲート通過可能な実装を優先する。

---

## ダッシュボード（`make ralph RALPH_ARGS="--monitor"`）

このリポジトリでは upstream の `ralph --monitor` を **プロジェクト用 tmux レイアウト**（`.ralph/scripts/ralph-start-monitor.sh`）で置き換えています。

| ペイン | 内容 |
| ------ | ---- |
| 左 | Ralph ループ（`--live` なし。生ストリームは出さない） |
| 右上 | **ストリーム要約**（`ralph-stream-summary.sh --follow` → `.ralph/live-summary.log`） |
| 右下 | `ralph-monitor` |

保存済みログを一度だけ見る: `make ralph-stream-summary` または  
`.ralph/scripts/ralph-stream-summary.sh .ralph/logs/claude_output_*_stream.log`

**強制停止**: `Ctrl+C` が効かない・API 待機でフリーズしたときは [緊急時の動作 → tmux の強制終了](#tmux-force-kill) を参照。

## ダッシュボード `ralph-monitor` の読み方（右下）

```text
Current Status
  Loop Count:     #N         … 累積ループ数
  Status:         running    … running / paused / halted / completed
  API Calls:      M/MAX      … 1 時間あたり呼び出し
  Current Task:   <title>    … fix_plan.md の ## In Progress
  Remaining:      K unchecked in fix_plan.md
```

下段:

- `Claude Code Progress` … 直近の Claude 実行中の経過秒数・最新出力（最大 60 文字）
- `Recent Activity` … `.ralph/logs/ralph.log` の末尾 8 行

---

## 主要ファイル一覧

```text
.ralph/
  backlog.md                  # 粗い機能一覧（plan 入力）
  review_plan.md              # レビュータスク台帳
  decisions-pending.md        # 未決定の人間判断（scripts が再生成）
  plans/<slug>.md             # 詳細実装計画 + Human Decisions
  reviews/YYYY-MM-DD-<slug>.md
  scripts/ralph-start.sh             # make ralph の入口
  scripts/ralph-work-select.sh       # Agent: 次の作業を決定
  scripts/ralph-should-halt.sh       # 人間判断待ち + Agent 作業なし → ループ中断
  scripts/ralph-queue-reviews.sh     # Agent: review_plan へ review 追加
  scripts/ralph-gate.sh              # 実装前ゲート
  scripts/ralph-decisions-index.sh   # 未決定一覧の再生成
  scripts/ralph-decisions-resolve.sh # 対話式に意思決定を plan へ反映
  status.json                 # loop_count / status / current_task など（モニター用）
  progress.json               # Claude 実行中の進捗
  .response_analysis          # 直近ループの解析結果（current_task, work_summary, exit_signal, ...）
  .circuit_breaker_state      # サーキットブレーカー状態
  .call_count, .token_count   # 時間内の使用量
  .ralph_session              # Claude セッション継続情報
  logs/
    ralph.log                                # 人間可読の運用ログ
    claude_output_<dt>.log                   # Claude 応答（JSON、permission_denials を含む）
    claude_output_<dt>_stream.log            # ストリーミング生ログ
    metrics.jsonl                            # ループごとの timestamp/duration/calls
    archive/                                 # ローテーション退避先（既定）
```

### ログローテーション

`.ralph/logs` が肥大化したら、`.ralphrc` の設定で古いファイルを退避先へ移動する。

| 変数 | 意味 | 既定（本リポ） |
|------|------|----------------|
| `RALPH_LOG_ARCHIVE_DIR` | 退避先（相対はリポルート基準） | `.ralph/logs/archive` |
| `RALPH_LOG_ROTATE_DAYS` | 更新からこの日数超のファイルを対象 | `7` |

```bash
make ralph-rotate-logs-dry-run   # 対象のみ表示
make ralph-rotate-logs           # 退避実行
```

cron 例（毎日 3:00）:

```bash
0 3 * * * cd /path/to/flutter-template && make ralph-rotate-logs
```

---

## ループ状態の遷移

```mermaid
stateDiagram-v2
  [*] --> running
  running --> running: Loop OK
  running --> halted: permission_denied / circuit_breaker_open / integrity_failure
  running --> paused: api_limit (429 or 5h)
  paused --> running: limit reset
  running --> completed: graceful_exit (STATUS: COMPLETE)
  halted --> [*]
  completed --> [*]
```

各遷移は `status.json.status` / `last_action` で確認できる。

---

## API 制限と 429

- Anthropic から `api_error_status: 429` または `hit your limit` を検出すると **180 分待機**（`.ralphrc` の `API_LIMIT_WAIT_MINUTES`、デフォルト 60）
- 自動で再開する（人間操作不要）
- `MAX_CALLS_PER_HOUR`（`.ralphrc`、デフォルト 20）は **Ralph 側の独立した節制機構**。Anthropic の制限とは別タイマー
- `MAX_TOKENS_PER_HOUR` を `.ralphrc` で設定すれば、トークンベースの自己制限も可能

---

## サーキットブレーカー

`.ralph/.circuit_breaker_state` を見る。`state` が:

- `CLOSED`: 正常
- `OPEN`: 連続失敗で停止中。`reason` フィールドに原因が入る
- `HALF_OPEN`: クールダウン明けの試行中

`OPEN` の主な原因:

| 原因 | 対応 |
|------|------|
| `consecutive_permission_denials >= 3` | [permissions.md](./permissions.md) で根本対応 |
| `consecutive_no_progress >= CB_NO_PROGRESS_THRESHOLD` (3) | fix_plan のタスクが具体性不足の可能性 → 分解 |
| `consecutive_same_error >= CB_SAME_ERROR_THRESHOLD` (5) | 同じビルド/テストエラーが続く → 人間が手を入れる |

リセット:

```bash
ralph --reset-circuit
```

---

## ログの読み方

### 直近の Claude が「何をやろうとして」「どう拒否されたか」

```bash
# ファイル特定
ls -lt .ralph/logs/claude_output_*.log | head -3

# permission_denials だけ取り出す
jq '.permission_denials // empty' .ralph/logs/claude_output_<最新>.log
```

### このループでの作業要約

```bash
jq -r '.analysis.work_summary' .ralph/.response_analysis
```

### メトリクス（ループ所要時間など）

```bash
tail -20 .ralph/logs/metrics.jsonl | jq .
```

---

## 緊急時の動作

| 症状 | 対応 |
|------|------|
| ループが暴走している（ファイルを大量変更） | tmux 左ペインで Ctrl+C → `git status` で確認 → 必要に応じて `git restore`（ただし `.ralph/`, `.ralphrc` は復元すること） |
| Ctrl+C で止まらない（`--monitor` / tmux） | 下記 [tmux の強制終了](#tmux-force-kill)。左ペイン（Ralph Loop）を優先して閉じる |
| Ctrl+C で止まらない（フォアグラウンド） | `pkill -INT -f ralph_loop.sh` → 残る `claude` プロセスは `pkill claude` |
| `.ralph/` を誤って削除した | `.ralph/PROMPT.md` `.ralph/AGENT.md` `.ralph/fix_plan.md` `.ralphrc` を Git 履歴から復元 |
| Claude のセッションが古くて挙動が変 | `rm .ralph/.ralph_session .ralph/.claude_session_id` で新規開始 |

<a id="tmux-force-kill"></a>

### tmux の強制終了（`--monitor` 時）

`make ralph RALPH_ARGS="--monitor"` は tmux 上で動く。API 上限待機などでプロセスがフリーズし、キー入力（`Ctrl+C` 含む）を受け付けないときは、**ペイン（画面）ごと閉じる**のが最も手っ取り早く確実。

#### ペインごと強制終了（推奨）

対象ペインにフォーカスした状態で:

1. `Ctrl+b` を押して離す（tmux のプレフィックスキー）
2. `x` を押す
3. 画面下に `kill-pane? (y/n)` と出たら `y` を押す

| 止めたい対象 | ペイン |
|--------------|--------|
| Ralph ループ本体 | **左**（Ralph Loop） |
| ストリーム要約だけ | 右上 |
| モニターだけ | 右下 |

ループを止めたいときは **左ペイン** を閉じる。右下だけ閉じてもループは動き続ける。

#### ウィンドウごと消す

ペイン単位ではなく、tmux のタブ（ウィンドウ）ごと消す場合:

1. `Ctrl+b` を押して離す
2. `&` を押す
3. 確認で `y`

#### それでも残る場合

別ターミナルから:

```bash
pkill -INT -f ralph_loop.sh
pkill claude
tmux ls                    # セッション名を確認（例: ralph-1748000000）
tmux kill-session -t <名前>
```

---


## 関連ドキュメント

- [setup.md](./setup.md) — 初期セットアップ
- [fix_plan.md](./fix_plan.md) — タスク管理
- [plans.md](./plans.md) — 実装計画・意思決定ゲート
- [reviews.md](./reviews.md) — レビュー運用
- [ecc-surface.md](./ecc-surface.md) — ECC スキル/ルールの使い分け
- [permissions.md](./permissions.md) — allow/deny
- [knowledge.md](./knowledge.md) — ナレッジ管理
- [../PROMPT.md](../PROMPT.md) — エージェントへの指示
- [../AGENT.md](../AGENT.md) — ビルド・テスト手順
