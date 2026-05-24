# テンプレート更新（`ralph enable --sync`）

upstream の `templates/` を既存プロジェクトに安全に反映する手順です。

---

## 基本ポリシー

| モード | 動作 |
|--------|------|
| `ralph enable --sync` | **不足ファイルのみ**追加。既存は skip |
| `ralph enable --sync --force` | 上記 + `manifest.json` の `syncOverwriteAllowlist` 内のみ上書き |

デフォルトでは **fix_plan / backlog / plans / reviews / knowledge の実行時データは上書きしません**。

---

## allowlist（extended デフォルト）

`templates/manifest.json` の `syncOverwriteAllowlist`:

- `PROMPT.md`
- `AGENT.md`
- `fix_plan.md`（注意: タスク履歴がある場合は `--force` 非推奨）
- `docs/setup.md`

プロジェクト固有にカスタムした PROMPT/AGENT は `--sync --force` 前にバックアップしてください。

---

## 推奨ワークフロー

```bash
# 1. upstream を install.sh で ~/.ralph に反映
cd ralph-claude-code-director && ./install.sh

# 2. プロジェクトで不足分だけ取り込み
cd /path/to/project
ralph enable --sync

# 3. 確認
make ralph-status-hint
test -f .ralph/scripts/ralph-queue-reviews.sh && echo OK
```

---

## 差分プレビュー（手動）

manifest の required 一覧とローカルを比較:

```bash
jq -r '.kinds.extended.required[]' ~/.ralph/templates/manifest.json | while read -r f; do
  test -e ".ralph/$f" || echo "MISSING: .ralph/$f"
done
```

---

## flutter-template との関係

**正本 = director `templates/extended/`**。flutter-template の `.ralph/` は実行時データを含むため、定期的に:

```bash
cd flutter-template
ralph enable --template extended --sync
```

で scripts/docs の不足を追随させます。双方向の手動 rsync は避け、upstream から `--sync` する方針を推奨します。

---

## バージョン確認

```bash
cat ~/.ralph/VERSION    # install.sh が manifest version を書き込み
```
