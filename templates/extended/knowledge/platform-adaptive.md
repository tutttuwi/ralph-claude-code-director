# Platform-Adaptive UI

iOS / Android の UI 差分を出すときの方針。

詳細手順は [docs/platform_adaptive.md](../../docs/platform_adaptive.md)。ここには **「なぜこの方式か」**だけ書く。

---

## 採用方針

外部パッケージは使わず **Flutter 標準機能** で切り替える。

- 抽象基底 `PlatformWidget`（`lib/core/presentation/widgets/platform/platform_widget.dart`）
- `buildMaterial(context)` / `buildCupertino(context)` で分岐
- 個別 Widget: `PlatformButton`, `PlatformSwitch`, `PlatformTextField`, `PlatformDialog`
- 判定: `isApple(context)` ヘルパー

### 採用理由

- 外部依存なし（パッケージ更新リスクを背負わない）
- テーマ経由で挙動を制御できる
- `pumpWidget` でユニットテスト可能

---

## やってはいけないこと

- `Platform.isIOS` を Widget 内で直接呼ばない（テストでオーバーライドしにくい）
- iOS だけのために Cupertino を直接 import しない（必ず Platform Widget 層を通す）

---

## 追記履歴

<!-- 新しい知見は ## YYYY-MM-DD: <要約> で末尾に追加 -->
