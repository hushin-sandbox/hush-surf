# hush-surf 要件定義書

## 1. プロジェクト概要

### 1.1 背景・目的
これまで Chrome 拡張機能 [Surfingkeys](https://github.com/brookhong/Surfingkeys) を利用していたが、以下の課題から自分用の代替拡張機能を自作する。

- 更新頻度の低下と肥大化したコードベース
- サプライチェーン攻撃（依存パッケージ・意図しない自動アップデート・過剰な権限）への懸念
- 実際には使っていない機能（Visual モード、Ace エディタ、PDF ビューア、プロキシ等）が多い

### 1.2 コンセプト
- **ゼロからのクリーンルーム独自実装**：Surfingkeys のソースコードは参照・流用せず、Manifest V3 と標準 Web API のみで新規に書き下ろす
- **必要十分な Vim ライク操作**に絞り込んだ、軽量・シンプル・監査可能な Chrome 拡張機能（Manifest V3）
- **ランタイム依存ゼロ**（外部ライブラリをバンドルしない）
- **自分専用のクリーンなカスタマイズ API** と、HTTPS URL からの手動ロード＆ローカルキャッシュ運用
- 当面はローカル（「パッケージ化されていない拡張機能を読み込む」）で運用し、将来的な Chrome Web Store 公開も見据えた MV3 ポリシー準拠設計とする

---

## 2. 非機能要件・技術方針

### 2.1 セキュリティ・サプライチェーン対策
- **ランタイム依存パッケージ 0**：拡張機能バンドルにサードパーティ製 npm パッケージを含めない
- **開発依存の最小化**：TypeScript + 最小限のバンドラ（`esbuild` 等）のみとし、ロックファイルでバージョン固定する
- **禁止事項**：`eval()` / `new Function()` / 外部 `<script>` タグ注入は使用しない
- **リモート設定の安全運用**：
  - HTTPS URL からの設定 JS 取得は **ユーザーによる手動操作（更新ボタン）** のみとする（起動ごとの自動リモート取得は行わない）
  - 取得した設定 JS は `chrome.storage.local` にキャッシュし、普段はローカルから高速・オフライン起動する
  - オプション画面に「取得元 URL / 最終更新日時 / SHA-256 ハッシュ / 文字数」を表示し、変化を視認できるようにする
- **最小権限の原則**：必要最小限の Chrome 権限のみ宣言する（`tabs`, `history`, `bookmarks`, `sessions`, `storage`, `userScripts`, `clipboardWrite` / `clipboardRead` 等を精査）

### 2.2 技術スタック・UI 方針
- **Manifest Version**：Manifest V3（Chrome 120+ 想定、`chrome.userScripts` API 利用）
- **言語**：TypeScript（`strict: true`）
- **UI 隔離**：ヒント・Omnibar・バナー通知・ヘルプ・検索バーはすべて **Shadow DOM** 内に描画し、ホストページの CSS と干渉させない
- **日本語環境対応**：IME 変換中（`KeyboardEvent.isComposing === true` / `keyCode === 229`）はキーハンドリングを無視する
- **SPA 対応**：`history.pushState` / `popstate` 等による URL 変化時もサイト別ルールが破綻しないよう考慮する
- **テスト**：コアロジック（キーシーケンス解析、URL マッチャー、Omnibar 検索・スコア計算、設定 API）に単体テストを用意する

---

## 3. 機能要件

### 3.1 コア入力エンジン（キーシーケンス＆モード管理）
- 複数文字のキーシーケンスに対応（例：`gg`, `cm`, `gnm`, `,z`, `gx0`, `<<`）
- 修飾キー対応（`<Ctrl-[>`, `<Alt-p>`, `<Esc>`, `<Enter>` 等）
- プレフィックス一致時の待機・タイムアウト処理、および `<Esc>` / `<Ctrl-[>` によるキャンセル
- **入力要素保護（Insert モード介入なし）**：
  - `input`, `textarea`, `select`, `[contenteditable]`, Shadow DOM 内の入力要素にフォーカスがある場合は自動でキーをページへパススルーする
  - 例外として `<Ctrl-[>`（`<Esc>` 相当）によるフォーカス解除のみサポートする
- **コマンド ID ベースのマップ設計 ＆ 組み込みデフォルト配列**：
  - デフォルト機能には明確なコマンド ID（例：`tab.prev`, `tab.next`, `history.back`, `page.reload`, `hint.openBackground`）を割り当てる
  - ユーザー設定で別キーにリマップする際、Surfingkeys の `>_r` のような一時退避ハックを不要にする
  - **最初から日常使いに最適化した配列を組み込みデフォルトとする**：`h`/`l`＝タブ移動、`H`/`L`＝履歴戻る/進む、`r`＝バックグラウンドヒント、`R`＝リロード、`{`/`}`＝前後ページリンク、`[`/`]`＝左右矢印送信、`S`＝選択/クリップボード検索（これにより個人設定ファイル側を極限までシンプルに保てる）

### 3.2 スクロール＆ページ移動
| デフォルトキー | 機能 | 備考 |
|---|---|---|
| `j` / `k` | 上下スクロール | `scrollStepSize`（初期値 `140`px）・`smoothScroll`（初期値 `true`）対応。スクロール可能な最寄りのコンテナも考慮 |
| `d` / `u` | 半画面下 / 上スクロール | スムーズスクロール対応 |
| `gg` / `G` | ページ先頭 / 末尾へ移動 | スムーズスクロール対応 |
| `H` / `L` | 履歴を戻る / 進む | デフォルトまたは設定で割当 |
| `R` | ページ再読み込み | デフォルトまたは設定で割当 |
| `{` / `}` | 前 / 次のページリンクをクリック | `prevLinkRegex` / `nextLinkRegex` に一致するリンクを検出 |
| `[` / `]` | `ArrowLeft` / `ArrowRight` キー送信 | サイト別ルールで上書き可能 |
| `gu` / `gU` | URL の親階層 / ルートへ移動 | |
| `gi` | ページ内の最初の可視入力欄にフォーカス | |
| `ge` | `chrome://extensions/` を新規タブで開く | |
| `gs` | `hush-surf` の設定画面 (`options.html`) を開く | |

### 3.3 リンクヒント（Hints）
- 設定可能なヒント文字セット（ユーザー現行値：`asdfgyuiowertnm`）、配置（`left` 等）
- ビューポート内の可視クリック可能要素（`a`, `button`, `input`, `textarea`, `select`, `summary`, `[role="button"]`, `[role="link"]`, `[tabindex]` 等）を抽出し、Shadow DOM オーバーレイにヒントを表示

| デフォルトキー | 機能 |
|---|---|
| `f` | 要素をクリック（リンクは現在タブで開く、入力欄はフォーカス） |
| `F` | リンクを新規アクティブタブで開く |
| `r` / `C` | リンクを新規バックグラウンドタブで開く |
| `cf` | 複数リンクを連続で新規バックグラウンドタブに開く（`Esc` で終了） |

### 3.4 タブ操作
| デフォルトキー | 機能 |
|---|---|
| `h` / `l` | 前 / 次のタブへ移動 |
| `g0` / `g$` | 先頭 / 末尾のタブへ移動 |
| `x` | 現在のタブを閉じる |
| `X` | 最後に閉じたタブを復元（`chrome.sessions.restore`） |
| `yt` | 現在のタブを複製 |
| `<<` / `>>` | 現在のタブを左 / 右へ移動 |
| `<Alt-p>` | タブのピン留めをトグル |
| `gx0` / `gx$` | 現在タブより左 / 右のタブをすべて閉じる（ピン留めタブは保護） |

### 3.5 クリップボード＆URLアクション
| デフォルトキー | 機能 |
|---|---|
| `yy` | 現在の URL をコピー |
| `yl` | 現在のページタイトルをコピー |
| `p` / `P` | クリップボードの URL（またはテキスト）を現在タブ / 新規タブで開く |
| `S` | 選択テキスト（未選択ならクリップボード）を既定検索エンジンで新規タブ検索 |

- コピー完了・エラー等を右上に軽量表示する **バナー（トースト）通知 UI** を提供する

### 3.6 軽量 Omnibar（コマンドパレット）
- **対象モード**：
  - `T`：現在ウィンドウ（または全ウィンドウ）の開いているタブをインクリメンタル検索して切替
  - `b`：ブックマーク検索して開く
  - `o`：履歴・URL 直接入力・検索エイリアス起動の統合ランチャー（`historyMUOrder` 設定対応）
  - 検索エイリアス直接起動 API（例：`oa` で `alc` 検索モードを直接開く）
- **操作**：
  - 候補選択：`Tab` / `Shift+Tab` / `Ctrl+n` / `Ctrl+p` / `ArrowDown` / `ArrowUp`
  - 決定：`Enter`（現在タブで開く）、`Shift+Enter` または `Ctrl+Enter`（新規タブで開く）
  - 閉じる：`Esc` / `Ctrl+[`
- **スコープ外（初期リリース）**：
  - 外部 API へのリアルタイム検索サジェスト通信（`npm`, `Amazon`, `X` 等の補完 API）は実装しない

### 3.7 ヘルプ表示＆ページ内検索
- **`?`（ヘルプ表示）**：
  - 現在ページで有効なキーバインド一覧をモーダル表示（カテゴリ別、サイト専用マップも確認可能）
- **キーシーケンス候補ポップアップ（右下表示）**：
  - `g` / `c` / `,` / `=` / `;` などのプレフィックス入力中、次に打てるコマンド候補一覧を画面右下にリアルタイム表示する
- **`<Alt-s>`（サイト単位の有効 / 無効切替）**：
  - 現在のドメインで `hush-surf` を有効 / 無効にトグル（`chrome.storage.local` に永続化、無効化中も `<Alt-s>` で再有効化可能、Options 画面からも一覧確認・解除可能）
- **`/`（ページ内簡易検索）※優先度：次点**
  - 部分一致（大文字小文字無視、正規表現なし）でページ内テキストを検索・ハイライト
  - `n` / `N` で次 / 前の一致箇所へ移動、`Esc` でハイライト解除

### 3.8 カスタマイズ API ＆ HTTPS 設定ロード機能

#### 3.8.1 実行アーキテクチャ
- `chrome.userScripts` API（`USER_SCRIPT` ワールド＋`configureWorld({ messaging: true })`）を利用し、ユーザーが用意した設定 JS を安全に実行する
- 設定 JS は通常のページ DOM（`document.querySelector`, `window.getSelection()`, `location.href` 等）に直接アクセスでき、同時に拡張機能が提供するクリーン API を通じてタブ操作・クリップボード・Omnibar・通知を呼び出せる
- 初回セットアップ時に Chrome の「ユーザースクリプトを許可」が未有効な場合、オプション画面に有効化手順を案内する

#### 3.8.2 設定 API 設計方針（独自クリーン API）
以下のような簡潔かつ直感的な API を提供する（詳細は基本設計フェーズで確定）：

- `settings`：`scrollStepSize`, `hintChars`, `hintAlign`, `nextLinkRegex`, `prevLinkRegex`, `historyMUOrder` 等
- `bind(keys, commandId)`：組み込みコマンドへのキー割当（退避ハック不要）
- `mapKey(keys, description, handler, options?)`：カスタムアクション定義（ヘルプ用カテゴリ・説明付き）
- `unmap(keys | keys[])`：キー無効化
- `disableAllExcept(keys[])`：指定キー以外を全無効化
- `onSite(matcher, (site) => { ... })`：URL プレフィックス / ドメイン / 正規表現ごとのルール定義
- `addSearchAlias(alias, name, urlTemplate)` / `removeSearchAlias(alias)`
- ヘルパー API：`openTab(url, { active? })`, `getTabs(query?)`, `copyText(text)`, `copyHtml(html, plainText?)`, `notify(message)`, `sendKey(key)`, `openOmnibar(options)`

#### 3.8.3 オプション画面（設定管理）
- HTTPS URL 入力欄＋「取得して保存（適用）」ボタン
- ローカル直接編集用のテキストエリア（フォールバック／検証用）
- 現在の読み込み状態表示（モード、取得元 URL、更新日時、SHA-256 ハッシュ、構文/実行エラー表示）
- 「デフォルトに戻す」ボタン

#### 3.8.4 カスタマイズ設定サンプル
新 API の利用例として、以下のカスタム操作を記述した設定サンプル（`examples/hush-surf.config.js`）をリポジトリに同梱する：

- **検索エイリアス**：`th`, `x`, `xf`, `3`, `r`, `wi`, `mdn`, `npm`, `am`, `k`, `alc`, `me`（`oa` / `otw` 等の直接起動含む）
- **コピー系**：`cm` (Markdown), `cM` (全タブ Markdown), `co` (Org), `cO` (全タブ Org), `cr` (Rich text HTML), `ct` (Textile), `ch` (Human readable), `cb` (Scrapbox), `ca` (HTML `<a>`), `cp` (PlantUML)
- **AI 要約・翻訳・外部ツール**：`=f` (Felo), `=o` (ChatGPT), `=c` (Claude), `=p` (Perplexity), `=g` (Gemini 要約), `=t` (Gemini 翻訳), `;t` (Google 翻訳), `;b` (はてブ / Pocket リダイレクト展開含む), `;G` (魚拓), `gS` (`chrome://settings/`)
- **org-protocol 連携**：`,m`, `,t`, `,l`, `,r`, `,z`（Booklog / Amazon JP / YouTube DOM 抽出含む）
- **URL 操作**：`=q` (クエリ削除), `=h` (ハッシュ削除), `=s` (Amazon ASIN 短縮)
- **サイト別ルール**：
  - Google Docs：全無効化
  - Gmail / X / Feedly / Figma：部分無効化（コピー系・org-capture 系は維持）
  - Prime Video / Netflix / YouTube：Video Speed Controller 共存（YouTube は動画操作キーも無効化＋`C`→`c`）
  - Google Slides / Google Drive PDF / Booklog / はてブ日付ページ：`[` / `]` 等の専用操作

---

## 4. 明確にスコープ外とするもの（Out of Scope）

- Visual モード（キャレット移動・テキスト選択）
- Ace エディタ連携
- 内蔵 PDF ビューア
- プロキシ管理機能
- Vim マーク（`m` / `'`）
- Insert モードでの Emacs キーバインドや絵文字補完
- 外部 API からの検索サジェスト補完（初期スコープ外）
- ページ内検索の正規表現対応
- 起動時の自動リモートコード取得
- Quickmarks（`gn` / `gO`）

---

## 5. 開発フェーズ計画

### Phase 1: 基盤 ＆ コアブラウザ操作（MVP 1）
- リポジトリ初期構築（TypeScript + esbuild + Manifest V3 + 単体テスト環境）
- コア入力エンジン（キーシーケンス、IME ガード、入力欄パススルー、コマンドレジストリ）
- スクロール、ページ移動（`{`/`}`, `[`/`]`, `gu`/`gU`, `gi`）、タブ操作（`h`/`l`/`g0`/`g$`/`x`/`X`/`yt`/`<<`/`>>`/`<Alt-p>`/`gx0`/`gx$`）
- リンクヒント（`f`/`F`/`r`/`C`/`cf`）
- クリップボード操作（`yy`/`yl`/`p`/`P`/`S`）＋バナー通知 UI

### Phase 2: Omnibar ＆ カスタマイズ基盤（MVP 2）
- 軽量 Omnibar（`T` タブ / `b` ブックマーク / `o` 履歴・URL・検索エイリアス / エイリアス直接起動）
- ヘルプモーダル（`?`）
- `chrome.userScripts` ベースのカスタマイズ実行基盤＋独自クリーン API
- オプション画面（HTTPS 手動フェッチ＆キャッシュ、ハッシュ表示、ローカル編集、エラー表示）
- サンプル設定ファイル（`examples/hush-surf.config.js`）の作成＆実機動作確認

### Phase 3: 次点機能 ＆ 磨き込み
- ページ内簡易検索（`/` + `n`/`N`）
- エッジケース検証・修正（iframe 内、Shadow DOM、SPA 遷移、Google Slides / Drive PDF / Booklog / Amazon 等の実サイト確認）
- 将来的な Chrome Web Store 公開に向けた権限・ドキュメント整理
