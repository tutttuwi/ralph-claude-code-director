# ナレッジ管理（.ralph/knowledge/）

ループの中で得た**判断・トレードオフ・落とし穴**を残し、次のループ・次のメンバーが同じ間違いを繰り返さないための仕組み。

エージェント向け: タスク着手前に**関連トピック**の md を Read し、ループ内で新しい知見を得たら**同じループ中に**追記する。

---

## なぜ `docs/` ではなく `.ralph/knowledge/` か

| 場所 | 想定読み手 | 内容 |
|------|----------|------|
| `docs/*.md` | 主に人間（プロジェクト外も含む） | 安定した手順・仕様 |
| `.ralph/knowledge/*.md` | 主に Ralph エージェント | ループ運用で得た一次情報・判断・痛み |

エージェントは PROMPT 経由で `.ralph/knowledge/` を毎タスク Read することを期待される（[../PROMPT.md](../PROMPT.md) 参照）。

---

## ディレクトリ構成

```text
.ralph/knowledge/
  README.md              # 一覧と索引（必ず最初に Read）
  architecture.md        # Clean Arch + Feature First + Riverpod の運用判断
  env-and-secrets.md     # .env.* を読まない理由、env.example 命名、envied
  build-and-test.md      # make / fvm / build_runner / テスト方針
  platform-adaptive.md   # iOS/Android UI 切替の採用判断（詳細は docs/platform_adaptive.md）
  payments.md            # RevenueCat / Stripe / InAppPurchase の運用方針
  decisions/             # ADR ライト（重要意思決定のみ）
    NNNN-<slug>.md
```

### 命名規約

- ファイル名は **kebab-case**、トピック単位（`<topic>.md`）
- 1 ファイル 1 トピック。横断的内容は分割する
- ADR は `decisions/NNNN-<slug>.md`（NNNN は連番）

---

## 追記テンプレ（必須）

各 md の末尾に時系列で追記する。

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

> Rationale や Alternatives は短くて構わないが、**他案を切った理由**を 1 行は残す。後で「なぜダメだったか」を辿れるようにするため。

---

## ループでの運用

```mermaid
flowchart LR
  start[ループ開始] --> readKb["関連 knowledge/*.md を Read"]
  readKb --> impl[実装]
  impl --> found{新しい判断/落とし穴?}
  found -- yes --> writeKb["該当 md に追記テンプレで追記"]
  found -- no --> done[ループ終了]
  writeKb --> done
```

### Read のタイミング

- `## In Progress` を更新するタイミングで、タイトルから連想されるトピックを Read
- 不明なら `.ralph/knowledge/README.md` の索引を辿る
- 関連がなさそうでも、新規 feature や core/ 変更は **`architecture.md` を必ず Read**

### Write のタイミング

- 採用 / 不採用の選択をしたとき
- 「これは罠だな」と思ったとき（次のループで同じことをしないため）
- ドキュメント化されていない暗黙ルールを発見したとき

### 書く / 書かない の境目

| 書く | 書かない |
|------|---------|
| なぜ A ではなく B を採用したか | A の使い方の手順（→ `docs/`） |
| 一見動くが避けるべきパターン | 単純な実装メモ（→ fix_plan の子箇条書き） |
| ライブラリの未文書化バグ | バージョン番号だけ |
| ループ運用で詰まったこと | 1 回限りのトラブル（再現性なし） |

---

## 棚卸し

| 頻度 | 作業 |
|------|------|
| 月次 | 重複統合・古くなった記述の更新・「Superseded by:」追記 |
| 四半期 | `.ralph/archive/knowledge-YYYY-Qn.md` へ移送（必要に応じて） |

棚卸しの責任者は人間（メンテナ）。エージェントには「**既存の追記を消さない・短縮しない**」を `PROMPT.md` で課す。

---

## 参照優先順位（エージェント向け）

迷ったとき以下の順で Read する。

1. `.ralph/PROMPT.md`（ループ毎の指示）
2. `.ralph/docs/*.md`（運用ルール）
3. `.ralph/knowledge/README.md` → 関連 `.ralph/knowledge/<topic>.md`
4. `.ralph/AGENT.md`（ビルド/テスト/環境）
5. プロジェクトの `docs/*.md`（仕様・手順）
6. 実コード
