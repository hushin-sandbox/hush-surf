# Chrome Web Store 公開申請ガイド（hush-surf v0.1.0）

Chrome Web Store Developer Dashboard（`https://chrome.google.com/webstore/devconsole`）へ初回登録・申請するための手順と、そのままコピー＆ペーストできる申請用テキスト一式です。

---

## 0. 事前チェック（提出前に1回だけ確認）

- [ ] `docs/privacy-policy.md` を含む最新コミットが GitHub `main` ブランチへ push されており、以下が HTTP 200 で開けること：
  `https://github.com/hushin-sandbox/hush-surf/blob/main/docs/privacy-policy.md`
- [ ] `npm run zip` で生成した最新パッケージが手元にあること：
  `release/hush-surf-v0.1.0.zip`

---

## 1. パッケージ（Package）アップロード

1. [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) を開く
2. **「新しいアイテムを追加（Add new item）」** をクリック
3. **`release/hush-surf-v0.1.0.zip`** をアップロード

---

## 2. ストアの掲載情報（Store listing）

### 基本情報

| 項目 | 入力値 |
|---|---|
| **タイトル** | `hush-surf`（manifest.json から自動反映） |
| **概要（Summary）** | `Minimal, auditable Vim-like keyboard navigation for Chrome with zero runtime dependencies.`（manifest.json から自動反映 / 90文字） |
| **カテゴリ（Category）** | `Workflow & Planning`（日本語 UI の場合：`ワークフローとプランニング` または `生産性向上` / `デベロッパー ツール`） |
| **言語（Language）** | `日本語` または `English`（下記説明文は日英併記のためどちらでも可。英語メインにして日本語説明を併記するとグローバル検索にもヒットしやすい） |
| **ホームページ URL** | `https://github.com/hushin-sandbox/hush-surf` |
| **サポート URL** | `https://github.com/hushin-sandbox/hush-surf/issues` |

### 詳細な説明（Description）— コピペ用（EN + JA）

```text
hush-surf is a lightweight, auditable Vim-like keyboard navigation extension for Chrome (Manifest V3) built from scratch with zero runtime dependencies.

KEY FEATURES
• Smooth Keyboard Navigation & Scrolling
  Scroll comfortably with j/k, d/u, gg/G; navigate history (H/L), reload (R), follow prev/next pagination ({ / }), move up URL hierarchy (gu / gU), and focus the first visible input (gi).
• Prefix-Free Link Hints
  Click any visible link, button, or input without a mouse: f (open), F (new active tab), r / C (background tab), and cf (open multiple links continuously).
• Fast Tab & Clipboard Workflows
  Switch tabs (h/l, g0/g$), close/restore (x/X), duplicate (yt), move (<< / >>), pin (<Alt-p>), close left/right tabs (gx0/gx$), copy URL/title (yy/yl), open or search clipboard/selection (p/P/S).
• Lightweight Omnibar & Helper UI
  Search open tabs (T), bookmarks (b), and history/URLs/search aliases (o). View live key-sequence candidates in the bottom-right popup, inspect all active shortcuts (?), search in-page (/), and pause/resume per site (<Alt-s>).
• Isolated Shadow DOM & Japanese IME Support
  All UI overlays render inside an isolated Shadow DOM so page styles never interfere. IME composition events are safely ignored.
• Auditable JavaScript Customization (chrome.userScripts)
  Optional customization via Chrome's official USER_SCRIPT world (bind, mapKey, unmap, onSite, addSearchAlias). Supports local editing or manual HTTPS import with local caching and SHA-256 hash display—no eval(), no background auto-fetching, and zero third-party runtime dependencies.

---

hush-surf は、ランタイム依存ゼロ・Manifest V3 準拠でゼロから設計した、軽量かつ監査しやすい Vim ライクキーボード操作拡張機能です。

主な機能
• スムーズなスクロールとページ操作（j/k, d/u, gg/G, H/L, R, {/}, gu/gU, gi）
• プレフィックスフリーのリンクヒント（f / F / r / C / cf）
• 高速なタブ・クリップボード操作（h/l, x/X, yt, <</>>, <Alt-p>, gx0/gx$, yy/yl, p/P/S）
• 軽量 Omnibar と補助 UI（タブ検索 T / ブックマーク b / 履歴・URL・検索エイリアス o / 候補ポップアップ / ヘルプ ? / ページ内検索 / / サイト単位の有効無効切替 <Alt-s>）
• Shadow DOM による UI 完全隔離と日本語 IME 変換中ガード
• chrome.userScripts による安全な JS カスタマイズ（ローカル編集・HTTPS 手動取得キャッシュ・SHA-256 表示、eval() 不使用）
```

### グラフィック アセット（Graphic assets）

| 項目 | アップロードするファイル | 仕様 |
|---|---|---|
| **ストア アイコン** | `assets/store/store-icon-128.png` | 128×128 PNG（RGBA / 96×96 + 16px 余白） |
| **プロモーション タイル（小）** | `assets/store/promo-small-440x280.png` | 440×280 PNG（RGB / 透過なし） |
| **スクリーンショット 1** | `assets/store/screenshot-1-hints-1280x800.png` | 1280×800 PNG（RGB / リンクヒント＆キーシーケンス候補） |
| **スクリーンショット 2** | `assets/store/screenshot-2-omnibar-1280x800.png` | 1280×800 PNG（RGB / Omnibar＆ヘルプ一覧） |
| **スクリーンショット 3** | `assets/store/screenshot-3-options-1280x800.png` | 1280×800 PNG（RGB / カスタム設定＆SHA-256 キャッシュ） |

---

## 3. プライバシー（Privacy practices）— 審査通過の最重要セクション

> **ポイント**：Chrome Web Store の審査担当者は英語で読むため、各理由欄はそのまま使える英語文面を用意しています。

### 単一用途の説明（Single purpose description）

```text
Provide Vim-like keyboard navigation, link hints, a local Omnibar (tabs/bookmarks/history), and user-scriptable keybinding customization across webpages in Chrome.
```

### 権限の正当性（Permission justifications）

| 権限 | コピペ用テキスト（English） |
|---|---|
| **`tabs`** | `Required to switch between tabs (h/l, g0/g$), close/duplicate/move/pin tabs (x, yt, <</>>, Alt-p, gx0/gx$), open link hints in new or background tabs (F/r/cf), and list open tabs in the local Omnibar (T).` |
| **`history`** | `Required exclusively to search and display local browsing history suggestions when the user opens the Omnibar (o). History data never leaves the browser.` |
| **`bookmarks`** | `Required exclusively to search and open the user's bookmarks when the user opens the Bookmark Omnibar (b). Bookmark data never leaves the browser.` |
| **`sessions`** | `Required exclusively to restore the most recently closed tab when the user presses X.` |
| **`storage`** | `Required to locally cache user-authored or user-imported configuration scripts, their SHA-256 verification metadata, and the list of per-site disabled hostnames (toggled via Alt-s) in chrome.storage.local.` |
| **`userScripts`** | `Required to safely execute optional user-authored configuration scripts (custom keybindings, search aliases, and per-site rules) inside Chrome's isolated USER_SCRIPT world. This feature is strictly opt-in and only activates after the user manually enables "Allow User Scripts" in Chrome's extension details page.` |
| **`scripting`** | `Required to register the bundled fallback content script (content.js) in the ISOLATED world when Chrome's "Allow User Scripts" toggle is disabled, ensuring built-in keyboard navigation works out of the box without user scripts enabled.` |
| **`clipboardRead`** | `Required to read clipboard text when the user explicitly presses p, P, or S to open a copied URL or search clipboard text.` |
| **`clipboardWrite`** | `Required to copy the current page URL, title, or user-formatted text/HTML to the clipboard when the user explicitly triggers copy shortcuts (yy, yl, or custom copy bindings).` |
| **`host_permissions` (`http://*/*`, `https://*/*`)** | `Required so keyboard navigation, link hints, smooth scrolling, in-page find, and Shadow DOM overlays work on any webpage the user browses, and to allow the Options page to fetch a user-specified HTTPS configuration file only when the user manually clicks the fetch button.` |

### リモートコードの使用（Are you using remote code?）

> **重要**：`hush-surf` は `chrome.userScripts` API を使い、ユーザーが手動で入力したローカル設定または HTTPS URL から手動インポートしたユーザー設定 JS を `USER_SCRIPT` ワールドで実行します。

- 選択：**「いいえ、リモートコードを使用していません（No, I am not using remote code）」** を選ぶか、審査で `userScripts` の手動 HTTPS インポートが問われた場合に備え、以下のように判断してください：
  - 本拡張機能自身は開発者サーバーからのリモートコード読み込み・実行を一切行わず、すべての拡張コードはパッケージ内に同梱されています（`eval()` / `new Function()` / 外部 `<script>` 注入なし）。
  - ユーザーによる任意のカスタマイズ JS 実行には Chrome 公式の `chrome.userScripts` API のみを使用し、Chrome の「ユーザースクリプトを許可」トグルによる明示的オプトインを前提としています。
  - もしフォーム上で「Yes, I am using remote code」を選ぶ必要がある場合（または審査官から `fetch` について質問された場合）は、以下の正当性説明を記入してください：

```text
All extension code is fully bundled inside the submitted package with zero runtime dependencies and no eval() or dynamic script tags. The extension does not load or execute developer-controlled remote code. Optionally, users may write their own configuration JavaScript locally or manually import their own HTTPS config file via an explicit button click on the Options page; that user-provided script is cached locally with SHA-256 hash verification and executed exclusively through Chrome's official chrome.userScripts API (USER_SCRIPT world), which requires the user to manually enable Chrome's "Allow User Scripts" toggle.
```

### データ使用（Data usage）

- **収集するユーザーデータ**：**すべてチェックなし**（開発者サーバーへの送信・収集・保存は一切行わないため）
- **以下の3つの宣言（Certifications）すべてにチェック**：
  - [x] I do not sell or transfer user data to third parties, outside of the approved use cases
  - [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
  - [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

### プライバシーポリシー URL（Privacy policy URL）

```text
https://github.com/hushin-sandbox/hush-surf/blob/main/docs/privacy-policy.md
```

---

## 4. 配布（Distribution）

| 項目 | 設定値 |
|---|---|
| **公開設定（Visibility）** | `公開（Public）` |
| **配布地域（Distribution）** | `すべての地域（All regions）` |
| **料金（Pricing）** | `無料（Free）` |

---

## 5. 提出＆審査待ち

1. 左メニューの「パッケージ」「ストアの掲載情報」「プライバシー」「配布」に未入力（赤マーク）がないことを確認
2. 右上の **「審査に提出（Submit for review）」** をクリック
3. 通常 1〜数日で審査結果がメールで届きます

> **初回審査が通ったあと**：Dashboard の URL から **Item ID**（32文字の英小文字）が確認できます。もし 2 回目以降の更新を CLI や GitHub Actions で自動化したくなったら、既存 GCP プロジェクト（`hobby-487823`）で Chrome Web Store API を有効化して自動化スクリプトを追加できます。
