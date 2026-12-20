# hush-surf

キーボード中心の Vim ライクなブラウジング操作を提供する、軽量かつ監査しやすい Chrome 拡張機能（Manifest V3 / ランタイム依存ゼロ）です。

## 特徴

- **サプライチェーン対策**：ランタイム依存 0、`eval()` 不使用、HTTPS 設定 JS の手動取得＋ローカルキャッシュ＋SHA-256 表示
- **快適なナビゲーションとスクロール**：スムーズスクロール（`j`/`k`, `d`/`u`, `gg`/`G`）、リンクヒント（`f`/`F`/`r`/`C`/`cf`）、タブ・履歴操作（`h`/`l`, `H`/`L`, `R`, `x`/`X`, `<Alt-p>` 等）、`<Alt-s>` によるサイト単位の有効・無効切替
- **軽量 Omnibar と補助 UI**：タブ検索（`T`）、ブックマーク検索（`b`）、履歴・URL・検索エイリアス（`o`）、キーシーケンス入力中の右下候補表示、ヘルプ一覧（`?`）、ページ内検索（`/`）、`ge`/`gs` による拡張管理・設定画面オープン
- **カスタマイズ API**：`chrome.userScripts` 上で動作する設定 JS（`onSite()`, `mapKey()`, `bind()`, `addSearchAlias()` 等、`types/hush-surf-config.d.ts` 型補完対応）
- **UI 隔離と日本語入力対応**：Shadow DOM によるページ CSS 隔離と IME 変換中ガード

## ビルドと検証

```bash
npm install
npm run typecheck
npm test
npm run build
npm run zip   # Chrome Web Store 提出用 release/hush-surf-v*.zip を生成
```

## Chrome への読み込み手順

1. `npm run build` を実行して `dist/` を生成
2. Chrome で `chrome://extensions` を開き、右上の「デベロッパー モード」を ON
3. 「パッケージ化されていない拡張機能を読み込む」から `dist/` フォルダを選択
4. カスタム設定 JS を使う場合は、`hush-surf` の「詳細」から **「ユーザースクリプトを許可」** を ON にする
5. ツールバーの `hush-surf` アイコン（または拡張機能のオプション）を開き、HTTPS URL から設定を取得、または [examples/hush-surf.config.js](./examples/hush-surf.config.js) を貼り付けて保存＆適用

## ドキュメント

- [docs/requirements.md](./docs/requirements.md) : 要件定義書
- [docs/design.md](./docs/design.md) : 基本設計書
- [docs/privacy-policy.md](./docs/privacy-policy.md) : プライバシーポリシー（日本語 / English）
- [docs/store-listing.md](./docs/store-listing.md) : Chrome Web Store 公開申請ガイド
- [examples/hush-surf.config.js](./examples/hush-surf.config.js) : カスタマイズ設定サンプル
