# ツール許可・拒否（ALLOWED_TOOLS / DISALLOWED_TOOLS）

`.ralphrc` で Claude Code に渡す `--allowedTools` / `--disallowedTools` を制御する。

このプロジェクトは **パターン A: 広い allow + 明示的な deny** を採用。

---

## 現在の設定（要約）

```bash
# .ralphrc 抜粋
ALLOWED_TOOLS="Write,Read,Edit,Glob,Grep,Bash(*)"
DISALLOWED_TOOLS="Bash(sudo *),Bash(rm -rf *),..,Read(.env.*),Read(**/.env.*),Write(.env.*),..,Read(**/*secret*),Read(id_rsa),Read(id_ed25519)"
```

完全な値は [`.ralphrc`](../../.ralphrc) を参照。

### 設計方針

- **allow は広く**: 自律ループが些細な許可不足で止まらないように `Bash(*)` を許可
- **deny で防波堤**: 破壊的コマンド・秘匿ファイル・SSH 鍵を明示拒否
- `~/.claude/settings.json` の `permissions.deny` と意味的に整合させる（**CLI の deny が優先**）
- **エージェントは試行しない**: deny は最後の砦。`PROMPT.md` の「禁止ツール方針」に従い、先に代替手段を取る（試行すると halt する）

---

## エージェント向け運用（試行禁止 → 代替 → 人間判断）

エージェントは **deny 対象のツールを呼ばない**。「動くか試す」は禁止（`permission_denied` → ループ halt）。

### 判断フロー

```mermaid
flowchart TD
  need[危険・秘匿操作が必要に見える] --> alt{安全な代替で<br/>十分か?}
  alt -- yes --> do[代替を実行して続行]
  alt -- no --> heavy{代替は可能だが<br/>手数・効率が著しく悪い?}
  heavy -- no --> do
  heavy -- yes --> esc[plan に Human Decision を追加<br/>status: blocked → decisions-index]
  esc --> blocked[ループ paused / STATUS: BLOCKED<br/>EXIT_SIGNAL: true<br/>make ralph で解消]
```

### 安全な代替（優先して使う）

| deny 対象の意図 | 推奨代替 |
|-----------------|----------|
| `sudo` | `make` / `fvm` / プロジェクト内コマンド。root が要る作業は人間向け手順を 1 行で記載 |
| `rm -rf` | `Delete` ツールで個別削除、`fvm flutter clean`、`git restore` / `git checkout -- <path>` |
| `git clean` | 追跡ファイルは `git restore`；未追跡が障害なら Human Decision で人間実行を依頼 |
| `git reset` | `git restore .`、自分の変更の取り消し、ファイル単位の checkout |
| `git rebase` | ブランチ上で merge、または人間向け rebase 手順の記載 |
| `.env*` の Read/Write | `env.example`、`docs/setup.md`、`lib/core/env/app_env.dart` |
| `*secret*` / SSH 鍵 | 公開ドキュメントとプレースホルダのみ。実値は推測しない |

### 人間への判断依頼（代替が不十分なとき）

1. リンク済み `.ralph/plans/<slug>.md` に **Human Decision** を追加（テンプレは [PROMPT.md](../PROMPT.md) の「禁止ツール方針」）
2. 選択肢は原則 **A: 代替で続行** / **B: 人間が手動実行** / **C: 人間が `.ralphrc` を変更**（エージェントは `.ralphrc` を編集しない）
3. `status: blocked` → `bash .ralph/scripts/ralph-decisions-index.sh`
4. ループを `STATUS: BLOCKED`, `EXIT_SIGNAL: true` で終了。人間は `make ralph`（`ralph-decisions-resolve`）で解消

`ralph-gate.sh` が exit 2 の間は実装コードを変更しない（[operations.md](./operations.md)）。

---

## ループとの関係

```mermaid
flowchart LR
  claude[Claude が tool を要求] --> chk{deny に該当?}
  chk -- yes --> denied[permission_denied 記録]
  chk -- no --> exec[実行]
  denied --> halt[Ralph がループ halt<br/>Issue #101]
```

`permission_denied` が出るとループは**意図的に halt** する（無限リトライを避ける）。再開には `.ralphrc` を見直すか、エージェントの行動を変える必要がある。

---

## halt したときの対応フロー

1. **拒否コマンドを特定**
   - `tail -n 30 .ralph/logs/ralph.log` で `🚫 Permission denied for ...` を探す
   - 表示が切り詰められている場合は `.ralph/logs/claude_output_<日時>.log` の `permission_denials` を JSON で読む
     ```bash
     jq '.permission_denials' .ralph/logs/claude_output_*.log | tail -50
     ```

2. **3 択で判断**

| 判断 | 例 | 対応 |
|------|-----|------|
| エージェントが間違っている | `.env.dev` を読もうとした | `PROMPT.md` / `knowledge/` に「やってはいけない」を追記。`.ralphrc` は触らない |
| allow が狭すぎる | 想定内の `make` などが拒否された | `ALLOWED_TOOLS` を見直す（既に `Bash(*)` なので通常は不要） |
| deny が広すぎる | 安全な `env.example` が deny にヒット | deny パターンをより限定する、または対象を改名（前例: `.env.example` → `env.example`） |

3. **`.ralphrc` を更新したら Ralph を再起動**

   実行中のプロセスは古い設定のまま。`Ctrl+C` で停止 → `ralph` 再起動。

---

## allow / deny 編集の指針

### 追加・削除の原則

- **deny の追加は積極的に**: 破壊的・機微情報アクセスは見つけ次第追加
- **allow の縮小は慎重に**: ループの自律性が落ちる。代わりに deny で限定する
- **deny にワイルドカードを書くときは false positive を確認**
  - 例: `Read(.env.*)` は `.env.example` も拒否する → このプロジェクトは `env.example` へリネーム済み

### パターン記法

| パターン | 意味 |
|---------|------|
| `Bash(*)` | すべての Bash コマンド |
| `Bash(git *)` | `git ...` で始まる Bash |
| `Bash(rm -rf *)` | `rm -rf` で始まる Bash |
| `Read(.env)` | リポジトリ直下の `.env` ファイル |
| `Read(.env.*)` | `.env.dev`, `.env.example` などすべて |
| `Read(**/.env.*)` | サブディレクトリも含む |

---

## `~/.claude/settings.json` との関係

| 設定源 | 役割 | 優先度 |
|--------|------|--------|
| `~/.claude/settings.json` `permissions.{allow,deny,ask}` | ユーザー全体のデフォルト | 低（CLI 指定で上書きされる） |
| `.ralphrc` `ALLOWED_TOOLS` / `DISALLOWED_TOOLS` | プロジェクト単位 | 中 |
| `ralph --allowed-tools / --disallowed-tools` | 起動時 CLI | 高（環境変数 `CLAUDE_ALLOWED_TOOLS` も同等） |

> Ralph は `--allowedTools` / `--disallowedTools` を明示するため、`settings.json` の `ask` は **使えない**。`ask` 相当の対話プロンプトは表示されない（自動拒否か自動許可のどちらかになる）。

---

## 落とし穴メモ

- `.env.example` のように **doted filename + ワイルドカード** は誤爆しやすい → このプロジェクトは [env.example](../../env.example) 命名で回避
- ログの拒否コマンド表示は **60 文字で切り詰め**。本物のコマンドは `claude_output_*.log` の `permission_denials.tool_input.command` を見る
- circuit breaker が連続 permission denied で OPEN になることがある → `ralph --reset-circuit`
