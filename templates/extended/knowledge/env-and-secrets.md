# Environment & Secrets

`.env.*` ファイル・秘匿情報の扱いに関するプロジェクト固有判断。

ルールの正は [../docs/permissions.md](../docs/permissions.md) と [../PROMPT.md](../PROMPT.md) の **禁止ツール方針** / **秘密と環境ファイル** セクション。

---

## なぜ `.env.*` を Ralph に読ませないか

- 秘匿値の漏洩リスク（応答ログ・トランスクリプトに残る）
- `~/.claude/settings.json` と `.ralphrc` の双方で `Read(.env.*)` を deny
- ループ中に Read を試みると `permission_denied` でループ halt（[../docs/permissions.md](../docs/permissions.md) 参照）

---

## `env.example` の命名（重要）

- 当初は `.env.example` だったが、`Read(.env.*)` と `Read(**/.env.*)` の deny に **マッチしてしまう**
- そのため `env.example` に改名した（`.env` で始まらないので deny されない）
- 同様に `ios/fastlane/env.example`, `android/fastlane/env.example`
- 人間は `cp env.example .env.dev` 等でコピーして使う

---

## envied の運用

- `lib/core/env/app_env.dart` で `@Envied(path: '.env.dev', name: 'DevAppEnvSource')` のように flavor 別に 3 つ定義
- 値追加の流れ:
  1. `env.example` にプレースホルダ追加
  2. `lib/core/env/app_env.dart` にフィールド追加
  3. `make gen` で `app_env.g.dart` を再生成
  4. 人間がローカル `.env.dev` / `.env.stg` / `.env.prod` に実値を入れる
- エージェントは 1〜3 だけ実施。`.env.*` の中身は触らない・読まない

---

## やってはいけないこと

- `cat .env.dev` / `ls .env*` 等の Bash 経由でのアクセス（deny される）
- 推測した秘密値を `env.example` やドキュメントに書く（プレースホルダのみ）
- `.env.*` の中身を前提とするテストを書く

---

## 追記履歴

## 2026-05-20: `.env.example` を `env.example` に改名

- Context: パターン A の deny (`Read(.env.*)`, `Read(**/.env.*)`) が `.env.example` にもヒットし、エージェントが Read できなかった
- Decision/Pattern: ファイル名を `env.example` に変更し、`.gitignore` / `docs/setup.md` / `.ralph/PROMPT.md` / `.ralph/AGENT.md` を更新
- Rationale: deny パターンを緩めると秘密値漏洩リスクが上がる。命名側で逃がす方が安全
- References:
  - file: `env.example`, `ios/fastlane/env.example`, `android/fastlane/env.example`, `.gitignore`, `ios/.gitignore`, `android/.gitignore`, `docs/setup.md`
