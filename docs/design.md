# hush-surf 基本設計書

## 1. 全体アーキテクチャ

Chrome Manifest V3 + `chrome.userScripts` API を採用し、**`eval` なし・`MAIN` ワールド非露出・ランタイム依存ゼロ**でカスタム JS 設定とコアエンジンを統合実行する。

```mermaid
flowchart TB
  subgraph Page["Webページ（タブ / iframe）"]
    MAIN["MAIN World（Webページ自身のJS）<br/>※拡張内部には一切アクセス不可"]
    subgraph US["USER_SCRIPT World（フォールバック時は ISOLATED World）"]
      Engine["content.js<br/>入力エンジン / Hints / Omnibar / Help / Find / Banner"]
      Config["ユーザー設定 JS<br/>（HTTPS取得 or ローカル編集のキャッシュ）"]
      UI["Shadow DOM UI<br/>（ページCSSと完全隔離）"]
      Config -->|"api経由で登録"| Engine
      Engine --> UI
    end
  end

  subgraph Ext["拡張機能コンテキスト"]
    SW["Service Worker (background.ts)<br/>RPCルータ / タブ・履歴・ブックマーク操作<br/>userScripts 登録管理"]
    Opt["Options 画面 (options.html/ts)<br/>HTTPS手動フェッチ / SHA-256表示 / ローカル編集"]
    Store[("chrome.storage.local<br/>設定ソース / メタデータ")]
    Opt -->|"fetch(httpsUrl) → 保存"| Store
    Opt -->|"再登録指示"| SW
    Store --> SW
  end

  US <-->|"chrome.runtime.sendMessage<br/>↔ onUserScriptMessage / onMessage"| SW
  SW -->|"chrome.userScripts.register<br/>[content.js, userConfig, finalize]"| US
```

### 1.1 なぜ `USER_SCRIPT` ワールド統合方式にするのか
1. **セキュリティ**：`MAIN` ワールド経由の `CustomEvent` / `window.postMessage` ブリッジを一切使わないため、悪意ある Web ページから特権 RPC をスプーフィング・盗聴される経路がない。
2. **DOM 操作の自然さ**：ユーザー設定内の `mapKey` コールバックがそのまま `document.querySelector()` / `window.getSelection()` / `location.href` を使える（Booklog / Amazon / Google Drive PDF / Google Slides 等の独自処理がそのまま動く）。
3. **権限境界の明確化**：`USER_SCRIPT` ワールドは直接 `chrome.tabs` や `chrome.storage` に触れず、すべて型定義された RPC（`src/shared/protocol.ts`）経由で Service Worker に依頼するため、監査性が非常に高い。
4. **初回フォールバック**：Chrome で「ユーザースクリプトを許可」がまだ OFF の状態でも、Service Worker が自動検知して `chrome.scripting.registerContentScripts`（`ISOLATED` ワールド）でデフォルト機能のみ起動し、Options 画面に有効化手順を表示する。

### 1.2 スクリプト注入シーケンス
`chrome.userScripts.register` の `js` 配列の順次実行保証を利用する：

1. `{ file: "content.js" }`：`hush-surf` エンジンを初期化し、`USER_SCRIPT` ワールド内のみに一時フック `globalThis.__hushSurfBootstrap` を公開
2. `{ code: wrappedUserConfig }`：ユーザー設定 JS を `try/catch` 付き IIFE で実行（引数 `api` を注入。構文・実行エラーは捕捉してバナー通知＆SW経由でログ保存）
3. `{ code: "globalThis.__hushSurfBootstrap?.finalize();" }`：一時フックを `delete` して破棄し、キーリスナーを有効化

---

## 2. ディレクトリ構成

```text
hush-surf/
├── manifest.json                 # Chrome MV3 マニフェスト（ビルド時に dist/ へコピー）
├── package.json                  # scripts + devDependencies のみ（dependencies は空）
├── tsconfig.json                 # strict: true
├── scripts/
│   └── build.mjs                 # esbuild による最小ビルドスクリプト（watch対応）
├── docs/
│   ├── requirements.md           # 要件定義書
│   └── design.md                 # 基本設計書（本ドキュメント）
├── types/
│   └── hush-surf-config.d.ts     # ユーザー設定JS向けの型定義（// @ts-check 補完用）
├── examples/
│   └── hush-surf.config.js       # カスタマイズ設定サンプル
├── src/
│   ├── shared/
│   │   ├── protocol.ts           # Content ↔ SW 間の型付き RPC メッセージ定義
│   │   ├── types.ts              # Settings, KeyBinding, SearchAlias, SiteRule 等の共通型
│   │   ├── keys.ts               # キー文字列パース・正規化（<Ctrl-[>, <Alt-p>, Shift記号 等）
│   │   ├── matcher.ts            # URL / ドメイン / 正規表現マッチャー
│   │   └── storage.ts            # chrome.storage.local の型安全ラッパー
│   ├── background/
│   │   ├── index.ts              # Service Worker エントリ（onUserScriptMessage / onMessage / ライフサイクル）
│   │   ├── rpc-handlers.ts       # tabs / history / bookmarks / sessions / openTab 等の実装
│   │   └── script-manager.ts     # chrome.userScripts / fallback contentScripts の登録・更新管理
│   ├── content/
│   │   ├── index.ts              # エンジン初期化・__hushSurfBootstrap 公開・finalize
│   │   ├── config-api.ts         # ユーザー設定向け公開 API（bind / mapKey / onSite 等）
│   │   ├── defaults.ts           # 組み込みデフォルト設定・コマンド一覧・デフォルト配列
│   │   ├── key-engine.ts         # キーシーケンス状態機械・IMEガード・入力要素判定・SPA対応サイトルール評価
│   │   ├── rpc-client.ts         # chrome.runtime.sendMessage の Promise ラッパー
│   │   ├── actions/
│   │   │   ├── scroll.ts         # j/k/d/u/gg/G + スクロール可能コンテナ探索
│   │   │   ├── navigation.ts     # { / } リンク検出、[ / ] 矢印送信、gu/gU、gi、H/L/R
│   │   │   ├── clipboard.ts      # yy/yl/p/P/S、copyText、copyHtml（ClipboardItem + フォールバック）
│   │   │   └── hints.ts          # クリック可能要素抽出・ヒントラベル生成・f/F/r/C/cf 制御
│   │   └── ui/
│   │       ├── shadow-host.ts    # 単一 Shadow DOM ホスト管理（レイジー生成・z-index最大・CSS隔離）
│   │       ├── banner.ts         # トースト通知 UI
│   │       ├── hints-overlay.ts  # ヒントラベル描画
│   │       ├── omnibar.ts        # 軽量コマンドパレット（T / b / o / 検索エイリアス）
│   │       ├── help-modal.ts     # ? キーバインド一覧モーダル
│   │       └── find-bar.ts       # / ページ内簡易検索バー（Phase 3）
│   └── options/
│       ├── options.html          # 設定管理画面
│       ├── options.css           # シンプルなスタイル
│       └── options.ts            # HTTPS手動フェッチ・SHA-256計算・ローカル編集・状態表示
└── tests/
    ├── keys.test.ts              # キー正規化・シーケンス状態機械テスト
    ├── matcher.test.ts           # サイトマッチャーテスト
    ├── hints.test.ts             # ヒントラベル生成アルゴリズムテスト
    └── omnibar-filter.test.ts    # Omnibar 検索・スコアリングテスト
```

---

## 3. 権限設計（`manifest.json`）

Chrome Web Store 公開も視野に入れ、必要最小限の権限にとどめる。

| 権限 | 用途 |
|---|---|
| `tabs` | タブ切替・一覧検索（`T`）・複製・移動・ピン留め・左右タブ閉じる・全タブURLコピー |
| `history` | Omnibar（`o`）での履歴検索 |
| `bookmarks` | Omnibar（`b`）でのブックマーク検索 |
| `sessions` | 閉じたタブの復元（`X`） |
| `storage` | ユーザー設定 JS とメタデータのローカルキャッシュ |
| `userScripts` | ユーザー設定 JS の安全な実行（`USER_SCRIPT` ワールド） |
| `scripting` | `userScripts` 未有効時のフォールバック登録 |
| `clipboardRead` | `p` / `P` / `S` でのクリップボード読み取り |
| `clipboardWrite` | `yy` / `yl` / `cm` / `cr` 等でのクリップボード書き込み |
| `host_permissions`: `["http://*/*", "https://*/*"]` | 全 Web ページでのキーボード操作・ヒント・Omnibar 提供（および Options 画面からの HTTPS 設定ファイル手動取得） |

---

## 4. 新カスタマイズ API 仕様（`hush-surf` DSL）

ユーザー設定 JS のスコープには `api` オブジェクトが注入される。`// @ts-check` と `types/hush-surf-config.d.ts` によりエディタ補完も利用可能。

### 4.1 組み込みコマンド ID 一覧（抜粋）
コマンド ID を指定して `api.bind(keys, commandId)` でリマップできる。

| カテゴリ | コマンド ID | 組み込みデフォルトキー |
|---|---|---|
| Scroll | `scroll.down` / `scroll.up` / `scroll.halfPageDown` / `scroll.halfPageUp` / `scroll.top` / `scroll.bottom` | `j` / `k` / `d` / `u` / `gg` / `G` |
| Hints | `hint.open` / `hint.openNewTab` / `hint.openBackground` / `hint.openMultiple` | `f` / `F` / `r`, `C` / `cf` |
| Tabs | `tab.prev` / `tab.next` / `tab.first` / `tab.last` / `tab.close` / `tab.restore` / `tab.duplicate` / `tab.moveLeft` / `tab.moveRight` / `tab.togglePin` / `tab.closeLeft` / `tab.closeRight` | `h` / `l` / `g0` / `g$` / `x` / `X` / `yt` / `<<` / `>>` / `<Alt-p>` / `gx0` / `gx$` |
| Navigation | `history.back` / `history.forward` / `page.reload` / `page.prevLink` / `page.nextLink` / `page.arrowLeft` / `page.arrowRight` / `url.parent` / `url.root` / `input.focusFirst` | `H` / `L` / `R` / `{` / `}` / `[` / `]` / `gu` / `gU` / `gi` |
| Clipboard | `clipboard.copyUrl` / `clipboard.copyTitle` / `clipboard.openUrl` / `clipboard.openUrlNewTab` / `search.selectionOrClipboard` | `yy` / `yl` / `p` / `P` / `S` |
| Omnibar / UI | `omnibar.tabs` / `omnibar.bookmarks` / `omnibar.open` / `chrome.extensions` / `chrome.options` / `ui.help` / `ui.toggleEnabled` / `ui.find` / `ui.findNext` / `ui.findPrev` | `T` / `b` / `o` / `ge` / `gs` / `?` / `<Alt-s>` / `/` / `n` / `N` |

### 4.2 API メソッド一覧

```ts
interface HushSurfApi {
  settings: {
    scrollStepSize: number;      // default: 140
    smoothScroll: boolean;       // default: true
    hintChars: string;           // default: 'asdfgyuiowertnm'
    hintAlign: 'left' | 'center' | 'right'; // default: 'left'
    nextLinkRegex: RegExp;
    prevLinkRegex: RegExp;
    historyMUOrder: boolean;     // default: false
    defaultSearchUrl: string;    // default: 'https://www.google.com/search?q={0}'
    keySequenceTimeoutMs: number;// default: 1000
  };

  // グローバルキーバインド
  bind(keys: string, commandId: CommandId): void;
  mapKey(keys: string, description: string, handler: () => void | Promise<void>, opts?: { category?: string }): void;
  unmap(keys: string | string[]): void;
  disableAllExcept(keys: string[]): void;

  // サイト別ルール（URL変化を動的に評価するため SPA でも動作）
  onSite(
    matcher: SiteMatcher | SiteMatcher[], // ドメイン 'booklog.jp' / プレフィックス 'https://...' / RegExp
    configure: (site: SiteScopeApi) => void,
  ): void;

  // 検索エイリアス
  addSearchAlias(alias: string, name: string, urlTemplate: string): void;
  removeSearchAlias(alias: string): void;

  // ヘルパーユーティリティ
  openTab(url: string, opts?: { active?: boolean; currentTab?: boolean }): Promise<void>;
  getTabs(opts?: { currentWindow?: boolean }): Promise<TabInfo[]>;
  copyText(text: string, notice?: string): Promise<void>;
  copyHtml(html: string, plainText: string, notice?: string): Promise<void>;
  notify(message: string, durationMs?: number): void;
  sendKey(key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Enter'): void;
  openOmnibar(opts: { mode: 'tabs' | 'bookmarks' | 'open' | 'search'; alias?: string }): void;
}
```

### 4.3 新 API での設定イメージ（現行設定からの書き直し例）

```js
// デフォルト配列が既に h/l=タブ, H/L=戻る進む, r=背景ヒント, R=リロード なので再マップ不要！
const {
  settings, mapKey, unmap, onSite,
  addSearchAlias, openTab, getTabs, copyText, copyHtml, notify, sendKey, openOmnibar,
} = api;

// 検索エイリアス
addSearchAlias('alc', 'alc', 'https://eow.alc.co.jp/search?q={0}');
mapKey('oa', 'Search alc', () => openOmnibar({ mode: 'search', alias: 'alc' }), { category: 'Search' });

// コピー系
mapKey('cm', 'Copy Markdown link', () => copyText(`[${document.title}](${location.href})`), { category: 'Copy' });
mapKey('cM', 'Copy all tabs (Markdown)', async () => {
  const tabs = await getTabs({ currentWindow: true });
  await copyText(tabs.map((t) => `- [${t.title}](${t.url})`).join('\n'));
}, { category: 'Copy' });

// サイト別ルール（SPA でも現在の URL に応じて動的に適用）
onSite('https://docs.google.com/document/', (site) => {
  site.disableAll();
});

onSite(['mail.google.com', 'x.com', 'feedly.com', 'https://www.figma.com/file'], (site) => {
  site.unmap(['j', 'k', 'o', 'd', 'u', 'T', 'f', 'F', 'C', 'x', 'S', 'H', 'L', '[', ']']);
});

onSite('booklog.jp', (site) => {
  site.mapKey(']', 'Next review', () => document.querySelector('#modal-review-next')?.click());
  site.mapKey('[', 'Prev review', () => document.querySelector('#modal-review-prev')?.click());
  site.mapKey('d', '読み終わった', () => document.querySelector('#status3')?.click());
});
```

---

## 5. コアモジュールの詳細設計ポイント

### 5.1 キー入力エンジン (`key-engine.ts`)
- **イベント捕捉**：`window.addEventListener('keydown', handler, true)`（キャプチャフェーズ）で処理
- **無視条件**：
  - `event.isComposing || event.keyCode === 229`（IME 変換中）
  - 単独の修飾キー押下（`Shift`, `Control`, `Alt`, `Meta`）
  - フォーカス要素が入力要素（`input`, `textarea`, `select`, `contenteditable`、および Shadow DOM 内の `activeElement` を再帰探索）。ただし `<Ctrl-[>` は `activeElement.blur()` を実行して通常モードへ戻す
- **キー表現の正規化 (`keys.ts`)**：
  - 通常文字はそのまま（`j`, `G`, `?`, `{`, `[`, `,`, `=`, `;`）
  - 修飾付きは `<Ctrl-[>`, `<Alt-p>`, `<Esc>`, `<Enter>`, `<Tab>`, `<Shift-Tab>` の形式に統一
- **動的サイトルール評価**：
  - キー入力のたびに現在の `location.href` に一致する `onSite` ルールを解決し、`グローバルマップ + 一致サイトのマップ/unmap/disableAll` の有効バインド表を構築（URL が変わらない間はキャッシュ）
- **プレフィックス管理**：
  - 完全一致かつ前方一致が無い → 即時実行
  - 前方一致あり → バッファに追加してタイムアウト待機（`Esc` / `<Ctrl-[>` で破棄）
  - 不一致 → バッファをクリアし、単体キーとして再評価（誤打鍵後の復帰をスムーズにする）

### 5.2 ヒント (`hints.ts`)
- **要素抽出**：`a[href], button, input:not([type="hidden"]), textarea, select, summary, [role="button"], [role="link"], [role="tab"], [onclick], [tabindex]:not([tabindex="-1"])` のうち、ビューポート内にあり `getBoundingClientRect()` の幅・高さ > 0 かつ `visibility !== 'hidden'` / `display !== 'none'` の要素を抽出
- **ラベル割り当て**：`hintChars` を基数としたプレフィックスフリー符号（どのラベルも他のラベルの接頭辞にならない）を生成し、入力一意確定時に即発火する
- **操作**：ヒント表示中は通常のキーエンジンを一時停止し、ヒント入力文字・`Backspace`・`Esc` のみ受け付ける

### 5.3 Omnibar (`omnibar.ts`)
- **単一 Shadow DOM オーバーレイ**として画面上部中央に表示
- **データ取得**：起動時（および入力変化時のデバウンス）に RPC で Service Worker から `tabs` / `bookmarks` / `history` を取得
- **フィルタリング**：スペース区切りの AND 部分一致（大文字小文字無視、タイトル・URL 両方を対象）
- **`o` モードの解釈**：
  - 先頭トークンが登録済み検索エイリアス＋スペースなら「検索モード」としてプレビュー表示（Enter でテンプレート URL を展開）
  - URL 形式（`https://...` や `example.com/...`）なら直接遷移候補を先頭表示
  - それ以外は履歴候補を絞り込み、候補が空またはそのまま確定時は既定検索エンジンで検索

### 5.4 オプション画面 ＆ HTTPS 設定ロード (`options.ts` + `script-manager.ts`)
- **保存データ構造（`chrome.storage.local`）**：
  ```ts
  interface StoredUserConfig {
    sourceType: 'none' | 'https' | 'local';
    sourceUrl?: string;
    code: string;
    sha256: string;
    updatedAt: string; // ISO8601
    lastError?: string;
  }
  ```
- **HTTPS 取得フロー**：
  1. ユーザーが `https://...` URL を入力し「取得して適用」をクリック（`https:` スキームのみ許可）
  2. `fetch(url, { cache: 'no-store' })` でテキスト取得
  3. `crypto.subtle.digest('SHA-256', ...)` でハッシュ計算
  4. `chrome.storage.local` へ保存 → SW へ `config.reload` RPC 送信 → `chrome.userScripts.unregister()` & `register()` を再実行
- **Service Worker 起動時**：`chrome.runtime.onInstalled` / `onStartup` / SW 初期化時に `script-manager.ts` が `chrome.userScripts.configureWorld({ messaging: true })` とスクリプト登録状態を同期する

---

## 6. 実装ロードマップ

| Phase | 内容 | 完了条件（受け入れ基準） |
|---|---|---|
| **Phase 1** | プロジェクト雛形（TS + esbuild + MV3 + node:test）＋コア入力エンジン＋スクロール＋タブ操作＋ヒント＋クリップボード＋バナー | Chrome にロードして `j/k/d/u/gg/G`, `h/l/H/L/R`, `x/X/yt/<</>>/<Alt-p>/gx0/gx$/g0/g$`, `f/F/r/C/cf`, `yy/yl/p/P/S`, `{/}/[/]/gu/gU/gi` が動作し、単体テストが全通過 |
| **Phase 2** | Omnibar (`T`/`b`/`o`/エイリアス) ＋ ヘルプ (`?`) ＋ `chrome.userScripts` 設定実行基盤 ＋ Options 画面（HTTPS手動取得・キャッシュ・SHA-256表示）＋ サンプル設定ファイル作成 | Options から HTTPS / ローカルで `examples/hush-surf.config.js` を適用し、コピー系・AI要約・org-protocol・サイト別ルール・Omnibar が実サイトで動作 |
| **Phase 3** | ページ内簡易検索（`/` + `n`/`N`）＋ エッジケース修正（iframe / Shadow DOM / SPA / 日本語IME）＋ ドキュメント整備 | 検索ハイライト＆移動が動作し、日常利用で Surfingkeys を完全置換できる状態 |
