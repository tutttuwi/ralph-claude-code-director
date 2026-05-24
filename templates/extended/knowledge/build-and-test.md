# Build & Test

ビルド・コード生成・テストに関するプロジェクト固有の運用判断。

手順の正は [../AGENT.md](../AGENT.md)。ここには **「なぜこうしたか / どこで詰まったか」**だけ書く。

---

## 鉄則

- `flutter` を直接呼ばない。必ず `fvm flutter` または `make` 経由
  - 理由: SDK バージョンは `.fvmrc` で固定。素の `flutter` だとローカル環境差が出る
  - 出典: `.cursor/rules/flutter-template.mdc`
- 新しい共通タスクは `make` ターゲット化して `AGENT.md` に追記する
- 生成ファイル (`*.g.dart`, `*.freezed.dart`) は **コミット対象**

---

## 主要 make ターゲット

| ターゲット | 内容 |
|-----------|------|
| `make init` | `fvm install` + `fvm flutter pub get` |
| `make gen` | `build_runner build --delete-conflicting-outputs` |
| `make lint` | `fvm flutter analyze` + import_sorter |
| `make test` | `fvm flutter test` |
| `make run-dev/stg/prod` | flavor ごと起動 |

---

## コード生成（build_runner）

- 使用ジェネレータ: `freezed`, `riverpod_generator`, `envied_generator`, ほか
- フィールド追加や Provider 追加のたびに `make gen` が必要
- `--delete-conflicting-outputs` を付けないと、過去の生成ファイルと衝突して失敗することがある

---

## テスト方針

- PROMPT 上の制約: **テストは 1 ループの労力の ~20% まで**
- 優先順: 実装 > ドキュメント > テスト
- 新規実装には**最低 1 件**のテストを付ける（`.cursor/rules/flutter-template.mdc`）
- テストファイルは `test/<同じパス>/<同名>_test.dart`

---

## やってはいけないこと

- `flutter pub get` を素で実行（`make init` か `fvm flutter pub get`）
- 生成物 `*.g.dart` を **手書きで修正**（次の `make gen` で消える）
- `.env.dev` の値に依存した固定テスト（envied は dev 値を埋め込むため、CI で再現しない）

---

## 追記履歴

<!-- 新しい知見は ## YYYY-MM-DD: <要約> で末尾に追加 -->

## 2026-05-23: Riverpod 3.x の StreamProvider.future はリスナーが居ないと値を発行しない

- Context: `authStateProvider`（`StreamProvider<AuthState>`）のテストで
  `await container.read(authStateProvider.future)` が 30 秒タイムアウトし、
  `Bad state: The provider authStateProvider was disposed during loading state,
  yet no value could be emitted.` で失敗した。素の `StreamProvider<int>((ref) => Stream.value(1))`
  でも同じ症状を再現したため、ユーザコードではなく Riverpod 3.x の挙動。
- Decision/Pattern: `ProviderContainer` で `StreamProvider.future` を `await` する前に
  必ず `container.listen(provider, (p, n) {})` を張る。`addTearDown(sub.close)`
  でリスナーを片付ければ後続テストへの影響もない。
  例: `test/features/auth/data/providers/auth_providers_test.dart`
- Rationale: Riverpod 3.x の `StreamProvider` は購読者が居ない状態だと
  `provider.future` の解決前に要素が破棄されることがある。本家テスト
  (`riverpod-3.2.1/test/old/legacy_providers/stream_provider/stream_provider_test.dart`)
  も `container.listen(provider, (p, n) {})` を先に張ってから `.future` を読む書き方で
  統一されている。
- 補足: `async*` でブロードキャストの `yield* controller.stream` をしている場合、
  「初期値が `.future` で受信できた直後」はまだ broadcast 側の購読が確立して
  いないことがある。`fake.emit()` を呼ぶ前に
  `for (var i = 0; i < 5; i++) { await Future<void>.delayed(Duration.zero); }`
  で event-loop を進めると伝播する。
- References:
  - file: test/features/auth/data/providers/auth_providers_test.dart
  - fix_plan: "Add NoOp auth data layer and Riverpod providers"

## 2026-05-23: BSD awk と GNU awk の `-v` は多行文字列を受け取れない

- Context: `.ralph/scripts/ralph-queue-reviews.sh` の `append_review` が
  `awk -v block="$block"` で複数行ブロック (`\n` 含む) を渡しており、macOS の
  `/usr/bin/awk` (BSD awk) で `awk: newline in string` 警告を出し、
  挿入結果がファイルに反映されない (mv 後も差分なし) 状態だった。
  Linux の GNU awk では同じコードが動くため、開発者ローカル (macOS) でだけ
  サイレントに失敗していた。
- Decision/Pattern: `awk -v` には**改行を含まないスカラー**だけ渡す。
  多行テキストを挿入したいときは:
  - bash で while-read + heredoc + tmp ファイルで完結させる、または
  - `awk` に標準入力経由で外部ファイルを `getline < "tmpfile"` で読み込む
  今回は前者 (pure-bash) を採用。理由は依存ゼロで読みやすいため。
- Rationale: `awk -v var=VALUE` は POSIX 上「テキスト文字列」と規定されるが、
  実装ごとに `\n` の扱いが分かれる:
  - GNU awk: そのまま `\n` を含む文字列として保持
  - BSD awk (macOS/FreeBSD): `\n` を許さず警告 + 切り詰めで処理続行
  シェルスクリプトを両環境で動かすなら多行 `-v` は避ける。
- 連動修正: 同スクリプトの完了判定 `awk '$0 ~ plan && /\[x\]/'` も「1 行内」
  前提だったため、fix_plan のタスク形式 (`- [x] Title` と `- Plan: …` が別行)
  にマッチせず常に 0 件を返していた。タスクブロック (見出し行 + サブバレット)
  単位の集計に書き換えて解消。
- References:
  - file: .ralph/scripts/ralph-queue-reviews.sh
  - fix_plan: "Fix ralph-queue-reviews.sh: detect completion across multi-line task bullets"

## 2026-05-23: `async*` + broadcast controller の「初期値 + 後続更新」合成は本番コード側の defect

- Context: `NoOpAuthRepository.watchState()` を
  ```dart
  Stream<AuthState> watchState() async* {
    yield _current;
    yield* _controller.stream; // _controller は broadcast
  }
  ```
  と書くと、`yield _current` 完了から `yield*` 到達までに `_emit()` が呼ばれた
  場合、broadcast 特性で当該 subscriber に届かない。auth_providers_test.dart の
  `for (var i = 0; i < 5; i++) { await Future.delayed(Duration.zero); }` は
  この race を回避するためのテスト側ワークアラウンドだが、**本番コードの defect**
  でもある (bootstrap で起動直後に同期的に `debugEmit` するケース、Firebase 実装で
  トークン検証が即時完了するケース等で UI に届かない)。
- Decision/Pattern: 「初期値 + 後続更新」を broadcast から合成するときは、
  `async*` ではなく **メソッド呼び出し時点で同期的に**「現在値キャッシュ +
  StreamController のミラー」を生成する。代替案:
  - `package:rxdart` の `BehaviorSubject.seeded(initial)` を採用
  - 自前で `Stream<T>.multi` などを使って購読確立時に同期的に初期値を流す
  Firebase Auth `authStateChanges()` のセマンティクス (= BehaviorSubject)
  に合わせる契約 (`AuthRepository.watchState()` の dartdoc) を満たすために必要。
- Rationale:
  - broadcast は late subscriber に過去イベントを再送しないため、
    yield と購読確立に時間差が生じる async* と本質的に相性が悪い
  - 同じ構成 (auth, payments, purchases) で実装テンプレを複製すると defect が拡散する
  - 既存知見 (上の 2026-05-23 Riverpod 3.x 注記) は「テストでこう書け」止まりだったが、
    実体は本番側を直すべき
- References:
  - file: lib/features/auth/data/repositories/noop_auth_repository.dart
  - review: .ralph/reviews/2026-05-23-auth-flow.md (Finding M1)
  - fix_plan: "Fix: NoOpAuthRepository.watchState() の初期値発行と broadcast 購読のレースを解消"

## 2026-05-24: Markdown を awk で解析するときは ``` で囲まれたコードブロックを必ず除外する

- Context: `.ralph/scripts/ralph-work-select.sh` の backlog 解析 awk が
  `## Features` 以降の最初の `- [ ] …` を拾うだけで、コードブロック (` ```markdown ` … ` ``` `)
  を区別していなかった。backlog.md の「Format:」直後にテンプレ
  `- [ ] <Feature title>` が code block として置かれていたため、本物の backlog 項目
  「共通利用コンポーネントの作成」が無視され、PLAN ループが常に `PLAN|<Feature title>` を
  返してプレースホルダ文字列を planning 対象に取りに行く誤動作をしていた。
  同スクリプトの **review_plan セクション** の awk は既に `in_code` を扱っていたため、
  この差異が原因だった。
- Decision/Pattern: Ralph の **Markdown を awk で解析するすべての箇所**で、
  以下のプレリュードを最初に置く:
  ```awk
  BEGIN { in_code=0 }
  /^```/ { in_code=!in_code; next }
  in_code { next }
  ```
  バックティック 3 つの行をトグルとして扱い、コードブロック内の行は機械処理から除外する。
  人間がテンプレートを書く慣習 (Format / Adding tasks / Task Breakdown など) と
  共存できる。
- Rationale:
  - Ralph の plan / fix_plan / review_plan / backlog は**全てが「人間向けの説明 +
    機械可読の項目」混在**で、テンプレ例を code block に置くのが慣習
  - code block を除外しないと、テンプレ更新だけでオーケストレーションが壊れる
    （= 人間がドキュメントを良くすると壊れるという最悪のフィードバックループ）
  - awk 側の前処理コストはゼロに近い (各行で 1 回の正規表現マッチ)
- References:
  - file: .ralph/scripts/ralph-work-select.sh (PLAN セクション)
  - file: .ralph/scripts/ralph-work-select.sh (REVIEW セクション、既に同パターン)
  - fix_plan: "Fix ralph-work-select.sh: skip code blocks when scanning backlog Features"

## 2026-05-24: ralph-gate.sh の awk regex が () を含むタスクタイトルをスキップする

- Context: work-select が「ボタン系 (AppPrimaryButton / ...)」のような括弧付きタイトルのタスクを
  常にスキップし、括弧なしの「カタログ docs/components.md を作成」だけを選んでいた。
  原因は ralph-gate.sh の `$0 ~ "^- \\[[~ xX]\\] " title` がタイトルを正規表現として評価し、
  `(` `)` `/` を正規表現のメタ文字として解釈するためタスクが見つからず exit 1 を返していた。
  work-select は exit 0 のタスクだけを選ぶため、結果として括弧付きタスクがすべて後回しになった。
- Decision/Pattern: awk の `$0 ~` を `/^- \[...\]/ && index($0, title) > 0` に変更し、
  リテラル比較でタスクを特定する。これは ralph-queue-reviews.sh で既に採用済みの同じパターン。
  **Ralph が管理する awk でタスクタイトルをパターンマッチする箇所はすべて index() を使う。**
- Rationale:
  - タスクタイトルは人間が自由に書けるため、`(` `)` `[` `]` `.` `*` 等の特殊文字が入り得る
  - `$0 ~ variable` は variable 内の正規表現特殊文字をエスケープしない
  - index() はリテラル比較なので特殊文字が入っても安全
- References:
  - file: .ralph/scripts/ralph-gate.sh
  - fix_plan: "fix: ralph-gate.sh — awk regex を index() リテラル比較に変更"

## 2026-05-24: flutter_test の testWidgets で未完了タイマーを持つ Future は Completer で生成する

- Context: AppLoadingButton のテストで `Future<void>.delayed(const Duration(seconds: 1))`
  を使って「未完了の非同期処理中」を模倣したところ、`A Timer is still pending even after
  the widget tree was disposed.` で失敗した。flutter_test は fake_async を使うため、
  1 秒の遅延タイマーがウィジェットツリー破棄後も残り、フレームワークのバリデーションで検出される。
- Decision/Pattern: 「永遠に完了しない Future」が必要な場合は `Completer<void>` を使い、
  テスト末尾で `ctrl.complete()` + `await tester.pumpAndSettle()` でクリーンアップする。
  タイマーを持たないため fake_async のバリデーションをパスできる。
  ```dart
  final ctrl = Completer<void>();
  // ... widget に渡す ...
  ctrl.complete(); // テスト末尾でクリーンアップ
  await tester.pumpAndSettle();
  ```
- Rationale: `Future.delayed` は fake_async の FakeTimer を生成する。テスト終了時に
  タイマーが残っていると AssertionError になる。Completer は内部タイマーを持たない。
- References:
  - file: test/core/presentation/widgets/app_button_test.dart
  - fix_plan: 共通コンポーネント: ボタン系

## 2026-05-24: Flutter 3.41.0 の FormField 系 API 破壊的変更

- Context: `DropdownButtonFormField.value` と `Radio.groupValue` / `Radio.onChanged` が
  Flutter 3.41.0（stable 2026-02-10）で deprecated となった。`make lint` が
  `deprecated_member_use` info で失敗する（`--fatal-infos` 相当扱い）。
- Decision/Pattern:
  - `DropdownButtonFormField.value` → `initialValue` に置換。
    初期値のみを渡す「非制御フォームフィールド」として扱う。
    外部から値を書き換えたい場合は `Key` でウィジェットを再生成する。
  - `Radio.groupValue` / `Radio.onChanged` → `RadioGroup<T>` ラッパーに移行。
    `AppRadio<T>` は各インスタンス自身が `RadioGroup` を持ち、
    `groupValue` + `onChanged` をそこへ渡す。複数の `AppRadio` が同じ
    `groupValue` を受け取ることで排他選択が維持される。
- Rationale: Flutter は FormField を「非制御」モデルへ移行させようとしている。
  `value` 廃止により、FormField は mount 時の初期値しか受け取れない。
  `RadioGroup` は「複数 Radio の共有状態」を DI 的に注入するパターン。
- References:
  - file: lib/core/presentation/widgets/app_input.dart
  - file: lib/core/presentation/widgets/app_select.dart
  - fix_plan: 共通コンポーネント: 入力系 基本 / 入力系 選択
