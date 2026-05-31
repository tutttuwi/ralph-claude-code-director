# Ralph インストール手順

`ralph-claude-code-director` から **グローバル CLI** と **プロジェクト `.ralph/`** を一貫してセットアップする手順です。

---

## 1. グローバルインストール

```bash
git clone <ralph-claude-code-director-url>
cd ralph-claude-code-director
./install.sh
```

`~/.ralph/templates/` に以下が配置されます:

- `basic/` — 最小構成（PROMPT, AGENT, fix_plan, specs）
- `extended/` — フルハーネス（scripts, docs, knowledge, plans, review_plan 等）
- `manifest.json` — 必須ファイル一覧と `--sync` 用メタデータ

`~/.local/bin` に `ralph`, `ralph-enable`, `ralph-setup` 等が入ります。PATH に `$HOME/.local/bin` を追加してください。

---

## 2. 既存プロジェクトへの有効化

```bash
cd /path/to/your-project
ralph enable                  # extended（デフォルト）
```

オプション:

```bash
ralph enable --template basic     # 最小構成のみ
ralph enable --sync               # 不足ファイルのみ追加（上書きなし）
ralph enable --sync --force       # allowlist 内のみ上書き
ralph enable --from beads         # タスク import（従来どおり）
```

---

## 3. 新規プロジェクト

```bash
ralph-setup my-app              # extended テンプレ
ralph-setup my-app --basic      # basic テンプレ
cd my-app
ralph --monitor
```

---

## 4. Makefile 連携（extended 推奨）

```makefile
include .ralph/fragments/Makefile.ralph.mk
```

これで `make ralph`, `make ralph-gate`, `make ralph-decisions-resolve` 等が使えます。

---

## 5. Web Director（任意）

```bash
pnpm install   # postinstall fixes node-pty spawn-helper permissions (pnpm + macOS)
pnpm infra:up
cp .env.example .env
cp .env.example apps/web/.env    # Prisma は apps/web/.env を参照
pnpm --filter @ralph-director/web db:generate
pnpm --filter @ralph-director/web db:push
pnpm --parallel -r dev
```

Postgres は **localhost:5433**（ローカル 5432 との競合回避）。詳細は `DIRECTOR.md`。

---

## 6. 旧構造からの移行

```bash
ralph-migrate
ralph enable --template extended --sync
```

---

## 関連ドキュメント

- [ralph-operating-guide.md](./ralph-operating-guide.md) — 日常運用索引
- [template-upgrade.md](./template-upgrade.md) — テンプレ更新ポリシー
- [DIRECTOR.md](../DIRECTOR.md) — Web ダッシュボード
