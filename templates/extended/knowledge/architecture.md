# Architecture Knowledge

Clean Architecture + Feature First + Riverpod + go_router のプロジェクト固有運用判断。

仕様の正は [docs/architecture.md](../../docs/architecture.md)。ここには **「なぜこうしたか / どこで詰まったか」**だけ書く。

---

## 基本ルール（再掲）

- レイヤ: `presentation` / `domain` / `data` を feature 単位で分け、`core/` は全体共通
- Provider は `@riverpod` 生成ベース。手書き Provider は理由なく増やさない
- 状態は `freezed` で immutable
- `go_router` の `GoRouter` も Provider 経由（`routerProvider`）

---

## 採用しているパターン

### sealed class でドメイン状態を表現

- `core/error/app_exception.dart` のように、エラー・結果型は **sealed class**
- `switch` を網羅的に書けるので、状態追加時に呼び出し側のコンパイルエラーで気付ける
- 例: `AuthState`, `PurchaseResult`, `PaymentResult`

### NoOp 実装の標準化

外部 SDK に依存するサービス（Analytics, Purchases, Payments）は次の 3 点セットで作る。

1. 抽象インターフェイス（`AnalyticsService`, `PurchaseService`, `PaymentService`）
2. `NoOpXxxService`（dev / test デフォルト）
3. 実装テンプレ（`FirebaseAnalyticsService`, `RevenueCatPurchaseService`, ...）

理由: dev 起動時に外部 SDK を初期化させない / テストで副作用を出さない / 本番有効化は Provider override で切替。

### Provider の override で環境切替

- `bootstrap.dart` で flavor (`dev` / `stg` / `prod`) に応じて override
- コード変更なしで `NoOp ⇄ 実装` を入れ替えられる

---

## やってはいけないこと

- `BuildContext` を domain/data 層に持ち込まない
- `riverpod_annotation` を使わない手書き Provider を追加しない（生成と統一）
- 直接 `flutter` コマンドを呼ばない（必ず `fvm flutter`、または `make` 経由）
- `flavor` 判定を分散させない（`AppEnv` 経由でだけ参照）

---

## 追記履歴

<!-- 新しい知見は ## YYYY-MM-DD: <要約> で末尾に追加 -->

## 2026-05-23: AuthState は freezed ではなく sealed class で実装

- Context: `.ralph/plans/auth-flow.md` は AuthState を "freezed" と指定していたが、
  プロジェクトの `lib/` 配下では freezed の利用実績がゼロ
  (生成ファイル `lib/oss_licenses.dart` のみ)。既存の状態系は
  `core/error/app_exception.dart` / `core/purchases/purchase_service.dart`
  / `core/payment/payment_service.dart` のいずれも素の sealed class +
  `final class` 派生で実装されている。
- Decision/Pattern: AuthState は sealed class + final class 派生で実装。
  各バリアントは手書きの `==`/`hashCode`/`toString` を持つ。
  `copyWith` が欲しい単純値オブジェクト (AuthUser) は手書き copyWith を持たせる。
- Rationale:
  - 既存パターン (PurchaseResult, PaymentResult, AppException) と一貫
  - build_runner 実行が不要 → Ralph 1 ループ内で完結可能
  - 各バリアントでフィールドが異なる (Authenticated は user を持つが他は持たない)
    ため、freezed の `@freezed` ユニオンよりも sealed class が表現としても素直
  - `architecture.md` の「状態は freezed で immutable」は freezed パッケージ縛り
    ではなく "immutable に管理する" 趣旨と解釈
- References:
  - file: lib/features/auth/domain/entities/auth_state.dart
  - file: lib/features/auth/domain/entities/auth_user.dart
  - file: lib/features/auth/domain/repositories/auth_repository.dart
  - fix_plan: Add auth domain layer (AuthState, AuthRepository)
  - plan: .ralph/plans/auth-flow.md

## 2026-05-24: ThemeExtension でデザイントークンを供給する

- Context: 共通コンポーネント群で spacing/radius/elevation/animation duration を統一参照するため、
  トークンの一次ソースを決める必要があった。`ThemeExtension` か トップレベル const クラスかが候補。
- Decision/Pattern: `ThemeExtension<AppTokens>` を採用し `ThemeData.extensions` に登録。
  ウィジェット内では `Theme.of(context).extension<AppTokens>()!` で参照。
  - `lib/core/presentation/theme/app_tokens.dart`: `AppTokens` (ThemeExtension, const defaults)
  - `lib/core/presentation/theme/app_text_styles.dart`: `AppTextStyles` (TextTheme extension メソッド)
  - `lib/core/presentation/theme/theme_provider.dart`: `appThemeProvider` + `buildAppTheme()`
  - `lib/app/app.dart`: `_buildTheme()` を削除し `ref.watch(appThemeProvider)` に置換
- Rationale:
  - Flutter 標準の機構。テーマ切替 (dark mode, flavor ごとのブランド) に対応できる
  - トップレベル const はテーマ切替が不可能でフレーバー差分に対応できない
  - `ThemeExtension.lerp` も実装済みのためアニメーション対応も将来可能
- References:
  - file: lib/core/presentation/theme/app_tokens.dart
  - file: lib/core/presentation/theme/app_text_styles.dart
  - file: lib/core/presentation/theme/theme_provider.dart
  - fix_plan: 共通コンポーネント: テーマトークン基盤を追加
  - plan: .ralph/plans/components.md (D4)
