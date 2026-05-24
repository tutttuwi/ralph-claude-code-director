# ECC 参照面（flutter-template / Ralph）

この Flutter リポ向けに選別した Everything Claude Code アセット。ECC 本体は `~/.claude/` にあり、Ralph エージェントは現在の **作業モード** に合うものだけを Read します。

根拠: Dart/Flutter（`pubspec.yaml`, `lib/`, `Makefile`, FVM）、Feature First + Riverpod。

## 作業モード

| モード | 検出条件 | 読む ECC |
| ------ | -------- | -------- |
| DAILY | 通常の fix_plan タスク | 下記 DAILY 表 |
| PLANNING | In Progress が `(plan)`, `(refine)` | DAILY + PLANNING |
| REVIEW | review_plan In Progress が `(review)` | DAILY + REVIEW |

常に適用: `.cursor/rules/flutter-template.mdc`、`.ralph/knowledge/`、`.ralph/AGENT.md`。

## DAILY（実装ループ）

### Rules（`~/.claude/rules/ecc/`）

- `dart/coding-style.md`
- `dart/patterns.md`
- `dart/testing.md`
- `dart/security.md`
- `common/code-review.md`
- `common/git-workflow.md`

### Skills（`~/.claude/skills/ecc/`）

- `dart-flutter-patterns` — Clean Architecture, Riverpod, Freezed
- `tdd-workflow` — 新挙動のテスト（PROMPT の ~20% 工数上限は維持）

### Commands（ビルド/テストで詰まったとき）

- `flutter-build` → `~/.claude/commands/flutter-build.md`
- `flutter-test` → `~/.claude/commands/flutter-test.md`

## PLANNING（plan / refine ループ）

### Skills

- `blueprint` — ステップ分解、依存、検証
- `product-capability` — 実装前の制約・不変条件

### Agents（大きな機能のみ）

- `code-architect` → `~/.claude/agents/code-architect.md`

### プロジェクトスキル

- `.ralph/skills/plan-from-backlog.md`

## REVIEW（レビューループ）

### Commands / agents

- `flutter-review` → `~/.claude/commands/flutter-review.md`（`flutter-reviewer` 起動）

### Skills

- `verification-loop` — `make lint`, `make test`, `fvm flutter analyze` への対応
- `security-review` — auth / 決済 / 秘密 / ネットワークがスコープに入るとき

### プロジェクトスキル

- `.ralph/skills/review-current-feature.md`

## LIBRARY（毎ループは読まない）

他言語ルール、物流/ネットワークスキル、Remotion など。必要時のみ検索。

## 機械可読マニフェスト

スクリプトやプロンプトが使うパス: [`.ralph/ecc-surface.yaml`](../ecc-surface.yaml)。

## メンテナンス

スタックが大きく変わったら ECC の `agent-sort` を再実行し、このファイルをリポの根拠に合わせて更新する。
