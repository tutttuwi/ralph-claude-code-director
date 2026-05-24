# Ralph 運用ガイド（プロジェクト索引）

このファイルは Ralph リポジトリの `docs/ralph-operating-guide.md` を展開時にコピーした索引です。
詳細ルールは `.ralph/docs/`、過去の判断は `.ralph/knowledge/` を参照してください。

## 日常運用

1. 人間は `.ralph/backlog.md` だけ編集する
2. `make ralph`（または `ralph`）でループ起動
3. 未決定の Human Decision がある場合は `make ralph-decisions-resolve` または Web Director で承認
4. 停止時は `make ralph-diagnose-halt` で原因確認

## 主要コマンド

| コマンド | 用途 |
|----------|------|
| `make ralph` | ループ起動 |
| `make ralph-gate` | 実装ゲート確認 |
| `make ralph-decisions` | 未決定一覧再生成 |
| `make ralph-status-hint` | open/blocked 要約 |
| `make ralph-diagnose-halt` | 停止原因一覧 |

## 用語（短縮）

- **backlog** — 人間の依頼リスト（`.ralph/backlog.md`）
- **fix_plan** — 実装タスク台帳（Agent が更新）
- **review_plan** — レビュータスク台帳（Agent が更新）
- **plan / plans/** — 機能単位の詳細計画 + Human Decisions
- **ゲート** — 未決定の Human Decision がある間、実装を止める仕組み

完全版: Ralph リポジトリ `docs/ralph-operating-guide.md`
