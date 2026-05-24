# Ralph セットアップ

このプロジェクトで Ralph ループを動かすための初期セットアップ手順。

エージェント向け: タスク着手前に **このファイル全体**と [knowledge.md](./knowledge.md) を Read すること。人間向けの概要は [docs/ralph.md](../../docs/ralph.md) を参照。

---

## 前提ツール

| ツール | 用途 |
|--------|------|
| `claude` (Claude Code CLI) | エージェント本体 |
| `ralph` (ralph-claude-code) | ループ管理 |
| `make` | プロジェクト共通タスク（推奨） |
| `jq` | Ralph が JSON 解析に使用 |
| `tmux` | `make ralph RALPH_ARGS=--monitor` で利用（任意） |

ビルド/テストコマンドは [AGENT.md](../AGENT.md) と [knowledge/build-and-test.md](../knowledge/build-and-test.md) を正とする。

---

## 初回セットアップ手順

### 1. グローバル Ralph のインストール（未導入の場合）

```bash
cd /path/to/ralph-claude-code-director
./install.sh
```

`~/.ralph/templates/` に `basic/` と `extended/` が配置されます。

### 2. プロジェクトへの Ralph 有効化

```bash
cd /path/to/your-project
ralph enable                  # extended テンプレ（デフォルト）
# ralph enable --template basic   # 最小構成のみ
```

既存の `.ralph/` がある場合:

```bash
ralph enable --sync           # 不足ファイルのみ追加（上書きなし）
ralph enable --sync --force   # allowlist 内のファイルのみ上書き
```

### 3. Makefile 連携（任意）

```makefile
include .ralph/fragments/Makefile.ralph.mk
```

または [fragments/Makefile.ralph.mk](../fragments/Makefile.ralph.mk) の内容をプロジェクト Makefile にコピー。

### 4. プロジェクト固有の TODO

| 項目 | ファイル |
|------|----------|
| ビルド/テスト手順 | `.ralph/AGENT.md`, `knowledge/build-and-test.md` |
| アーキテクチャ | `knowledge/architecture.md` |
| 環境変数方針 | `knowledge/env-and-secrets.md` |
| 人間の依頼リスト | `.ralph/backlog.md` |

### 5. 起動

```bash
make ralph
# または
ralph

# tmux モニター付き
make ralph RALPH_ARGS=--monitor
```

Web Director 経由の場合は `RALPH_HEADLESS=1` で起動し、未決定の Human Decision はブラウザ UI で承認します。

---

## 主要ファイル

| ファイル | 役割 |
|---------|------|
| `.ralphrc` | ループ設定・ツール許可/拒否 — [permissions.md](./permissions.md) |
| `.ralph/PROMPT.md` | 毎ループ Claude への指示 |
| `.ralph/AGENT.md` | ビルド/テスト手順 |
| `.ralph/fix_plan.md` | 実装タスク台帳 — [fix_plan.md](./fix_plan.md) |
| `.ralph/backlog.md` | 人間が編集する機能一覧 |
| `.ralph/review_plan.md` | レビュータスク台帳 — [reviews.md](./reviews.md) |
| `.ralph/plans/*.md` | 詳細実装計画 — [plans.md](./plans.md) |
| `.ralph/scripts/` | ゲート・work-select・decisions 等 |

---

## 動作確認

| 確認 | コマンド |
|------|----------|
| ゲート状態 | `make ralph-status-hint` |
| 停止原因 | `make ralph-diagnose-halt` |
| ループ状態 | `jq .status .ralph/status.json` |

詳細は [operations.md](./operations.md)。

---

## テンプレ更新

`ralph enable --sync` で upstream テンプレの**不足分だけ**取り込めます。上書きポリシーは Ralph リポジトリの `docs/template-upgrade.md` を参照。
