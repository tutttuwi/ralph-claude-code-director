# Ralph Knowledge Base

このディレクトリは、Ralph ループの中で得た**判断・トレードオフ・落とし穴**を蓄積する場所です。

> 運用ルールは [../docs/knowledge.md](../docs/knowledge.md) を参照。

---

## 必ず最初に読む

エージェントは `## In Progress` を更新する前に、タスク内容から関連トピックを選んで Read してください。

| トピック | ファイル | こんなときに読む |
|---------|---------|------------------|
| 構成・レイヤ責務・Provider | [architecture.md](./architecture.md) | core / features / providers を触る |
| 環境変数・秘匿情報 | [env-and-secrets.md](./env-and-secrets.md) | `.env`, `env.example`, `app_env.dart` 周辺 |
| ビルド・テスト・コード生成 | [build-and-test.md](./build-and-test.md) | `make`, `fvm flutter`, build_runner, テスト追加 |
| iOS/Android UI 切り替え | [platform-adaptive.md](./platform-adaptive.md) | プラットフォーム差分を出す UI |
| 課金 / 決済 | [payments.md](./payments.md) | RevenueCat / Stripe / InAppPurchase |
| 重要意思決定（ADR ライト） | [decisions/](./decisions/) | アーキテクチャ級の選択 |

---

## 追記のしかた

各 md の末尾に時系列で追記します。テンプレ:

```markdown
## YYYY-MM-DD: <一行要約>

- Context: <何が問題だったか / 何を判断する必要があったか>
- Decision/Pattern: <採用した方針・実装パターン>
- Rationale: <他案を採らなかった理由>
- References:
  - file: <変更したファイル>
  - fix_plan: <該当タスク行>
  - PR: <あれば>
```

### 命名規約

- ファイル名は **kebab-case**、トピック単位（`<topic>.md`）
- ADR は `decisions/NNNN-<slug>.md`（NNNN は 4 桁連番）
- 新トピックを追加したらこの README の表に行を足す

---

## 書く / 書かない の境目

| 書く | 書かない |
|------|---------|
| なぜ A ではなく B を採用したか | A の使い方の手順（→ `docs/`） |
| 一見動くが避けるべきパターン | 単純な実装メモ（→ fix_plan の子箇条書き） |
| ライブラリの未文書化バグ | バージョン番号だけ |
| ループ運用で詰まったこと | 1 回限りのトラブル（再現性なし） |

---

## 既存追記の扱い

- **既存の追記は消さない・短縮しない**（エージェント・人間とも）
- 古くなった内容は「Superseded by: YYYY-MM-DD」と注釈し残す
- 棚卸しは月次（メンテナが手動）
