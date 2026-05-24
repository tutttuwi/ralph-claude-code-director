# Ralph セットアップ

このプロジェクトで Ralph ループを動かすための初期セットアップ手順。

エージェント向け: タスク着手前に **このファイル全体**と [knowledge.md](./knowledge.md) を Read すること。人間向けの概要は [docs/ralph.md](../../docs/ralph.md) を参照。

---

## 前提ツール

| ツール | 用途 | 例 |
|--------|------|-----|
| `claude` (Claude Code CLI) | エージェント本体 | `claude --version` |
| `ralph` (ralph-claude-code) | ループ管理 | `ralph --version` |
| `fvm` | Flutter SDK 固定 | `fvm flutter --version` |
| `make` | プロジェクト共通タスク | `make help`（任意） |
| `jq` | Ralph が JSON 解析に使用 | `jq --version` |
| `tmux` | `ralph --monitor` で利用（任意） | `tmux -V` |

> `flutter` を直接呼ばず `fvm flutter` または `make` 経由で実行する（`.cursor/rules/flutter-template.mdc` で規定）。

---

## 初回セットアップ手順

### 1. ローカル環境変数の用意（人間が実施）

```bash
cp env.example .env.dev
cp env.example .env.stg
cp env.example .env.prod
# 各 .env.* を flavor に応じて編集
```

詳細は [docs/setup.md](../../docs/setup.md) と [.ralph/knowledge/env-and-secrets.md](../knowledge/env-and-secrets.md)。

### 2. Flutter 依存とコード生成

```bash
make init   # fvm install + flutter pub get
make gen    # build_runner（freezed, riverpod_generator, envied_generator）
```

### 3. Ralph 関連ファイルの確認

セットアップ済みの想定だが、欠けていれば再生成する。

| ファイル | 役割 | 補足 |
|---------|------|------|
| `.ralphrc` | ループ設定・ツール許可/拒否 | [permissions.md](./permissions.md) |
| `.ralph/PROMPT.md` | 毎ループ Claude に渡される指示（日本語） | 編集時は意図と機械語（`STATUS:` 等）を保つ |
| `.ralph/AGENT.md` | プロジェクト固有のビルド/テスト手順 | 人間 vs エージェントの役割分離あり |
| `.ralph/fix_plan.md` | タスク一覧と進捗 | [fix_plan.md](./fix_plan.md) |
| `.ralph/backlog.md` | 粗い機能一覧 | [plans.md](./plans.md) |
| `.ralph/plans/*.md` | 詳細実装計画 | [plans.md](./plans.md) |
| `.ralph/review_plan.md` | レビュータスク | [reviews.md](./reviews.md) |
| `.ralph/scripts/ralph-gate.sh` | 実装前ゲート | [operations.md](./operations.md) |
| `.ralph/scripts/ralph-decisions-resolve.sh` | 対話式意思決定 | `make ralph-decisions-resolve` |
| `.ralph/docs/*.md` | 運用ガイド（このディレクトリ） | エージェントが必要時 Read |
| `.ralph/knowledge/*.md` | 過去の判断・落とし穴 | [knowledge.md](./knowledge.md) |

新規プロジェクトであれば `ralph enable` で `.ralphrc`/`PROMPT.md`/`AGENT.md`/`fix_plan.md` の雛形を生成できる（既存ファイルは上書きされない）。

### 4. 起動

```bash
# 通常起動（フォアグラウンド）
ralph

# tmux ダッシュボード付き（左: ループ / 右上: live log / 右下: monitor）
ralph --monitor
```

停止は対象ペインで `Ctrl+C`。詳細は [operations.md](./operations.md)。

---

## 動作確認チェックリスト

| 確認項目 | コマンド / ファイル | 期待値 |
|----------|---------------------|--------|
| ループ実行中 | `jq .status .ralph/status.json` | `running` |
| 現在タスク | `jq .current_task .ralph/status.json` | fix_plan の `## In Progress` 内容 |
| 直近ログ | `tail -n 20 .ralph/logs/ralph.log` | `=== Starting Loop #N ===` などが追記される |
| Claude 応答 | `ls -lt .ralph/logs/claude_output_*.log \| head` | 直近のファイルが更新される |
| サーキットブレーカー | `jq .state .ralph/.circuit_breaker_state` | `CLOSED`（OPEN なら [operations.md](./operations.md) 参照） |

---

## トラブルシュート（最頻出のみ）

| 症状 | 一次切り分け |
|------|-------------|
| 即 halt（permission denied） | `tail .ralph/logs/ralph.log` → [permissions.md](./permissions.md) |
| 429 / API limit | ループは自動で 180 分待機（`API_LIMIT_WAIT_MINUTES`）。`status` が `paused` か確認 |
| `STATUS: COMPLETE` で停止 | `.ralph/.response_analysis` の `work_summary` を読み、本当に完了か判断 |
| Ctrl+C で止まらない | tmux なら **左ペイン (Ralph Loop)** にフォーカスして再度 `Ctrl+C` |

詳細は [operations.md](./operations.md) を参照。

> **`.ralphrc` のコメント:** `ralph enable --sync` で設定を同期すると、コメントが英語のテンプレートに戻ることがあります。値（`DISALLOWED_TOOLS` 等）はそのまま、コメントだけ [`.ralphrc`](../../.ralphrc) を手で日本語に戻すか、リポの版を再適用してください。
