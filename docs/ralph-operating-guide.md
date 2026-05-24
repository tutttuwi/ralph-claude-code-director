# Ralph 運用ガイド（汎用）

任意のプロジェクトで Ralph 自律ループを回すときの**人間向け索引**です。
プロジェクト展開時は `docs/ralph.md` としてコピーされ、詳細ルールは `.ralph/docs/`、過去の判断は `.ralph/knowledge/` にあります。

---

## 用語（短縮）

| 用語 | 意味 |
| ---- | ---- |
| **ゲート** | 未決定の Human Decision がある間、実装を止める仕組み（`ralph-gate.sh`） |
| **backlog** | 人間が書く依頼リスト（`.ralph/backlog.md`） |
| **fix_plan** | 実装タスク台帳（Agent が更新） |
| **review_plan** | レビュータスク台帳（Agent が更新） |
| **plan / plans/** | 機能単位の詳細計画 + Human Decisions |
| **HALT** | 人間判断待ちでループが `paused` になる状態 |

extended テンプレでは `make ralph`（`Makefile.ralph.mk` を include）が推奨エントリポイントです。

---

## 人間がやること（最小）

1. **`.ralph/backlog.md` に要件を記述**（機能・要件）
2. **`make ralph` または `ralph` で起動**
3. 未決定の Human Decision があれば対話または Web Director で承認
4. 停止時は `make ralph-diagnose-halt` で原因確認

人間は通常 **fix_plan / review_plan を編集しません**。

---

## コマンド早見表

| 目的 | コマンド |
| ---- | -------- |
| 通常起動 | `make ralph` または `ralph` |
| モニター付き | `make ralph RALPH_ARGS=--monitor` |
| 未決定一覧 | `make ralph-decisions` |
| 対話式解消 | `make ralph-decisions-resolve` |
| 状態サマリー | `make ralph-status-hint` |
| 停止原因 | `make ralph-diagnose-halt` |
| ゲート確認 | `make ralph-gate` |

---

## ファイル一覧（誰が触るか）

| パス | 人間 | Agent |
| ---- | ---- | ----- |
| `.ralph/backlog.md` | ◎ 追記 | Read |
| `.ralph/fix_plan.md` | × | ◎ 管理 |
| `.ralph/review_plan.md` | × | ◎ 管理 |
| `.ralph/plans/*.md` | △ 意思決定のみ | ◎ 作成 |
| `.ralph/PROMPT.md` | △ 方針変更時 | × 変更禁止 |
| `.ralphrc` | △ 設定時 | × |

---

## やりたいこと別の入口

| やりたいこと | 読むファイル |
|--------------|--------------|
| 初回セットアップ | `.ralph/docs/setup.md` |
| 計画・ゲート | `.ralph/docs/plans.md`, `.ralph/docs/work-selection.md` |
| レビュー | `.ralph/docs/reviews.md` |
| 権限・停止 | `.ralph/docs/permissions.md`, `.ralph/docs/operations.md` |
| テンプレ更新 | Ralph リポジトリ `docs/template-upgrade.md` |

---

## Web Director

`RALPH_HEADLESS=1` で起動すると TTY 対話をスキップし、未決定の Human Decision はブラウザ UI で承認します。bash ループ本体は変更しません。

詳細: リポジトリ `DIRECTOR.md`
