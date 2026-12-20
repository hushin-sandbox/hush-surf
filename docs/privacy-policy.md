# Privacy Policy / プライバシーポリシー

**hush-surf**
Last updated: 2026-12-20

---

## 日本語

### 1. 保存するデータ

本拡張機能がブラウザ内に保存するデータは以下の通りです。すべてローカル（`chrome.storage.local`）にのみ保存され、開発者のサーバーや第三者へ送信されることはありません。

| データ | 保存場所 | 用途 |
|---|---|---|
| カスタム設定 JS およびメタデータ（取得元 HTTPS URL・更新日時・SHA-256 ハッシュ・エラーログ） | ブラウザのローカルストレージ（`chrome.storage.local`） | ユーザーが登録したキーバインドやサイト別ルールのオフライン適用 |
| 無効化対象ホスト一覧（`<Alt-s>` で設定） | ブラウザのローカルストレージ（`chrome.storage.local`） | サイト単位の有効・無効状態の保持 |

### 2. 一時的に参照するデータ（すべて端末内処理）

本拡張機能は以下のブラウザ情報にアクセスしますが、**ユーザーの明示的なキーボード操作（ショートカット実行）に応じてブラウザ内でのみ処理**し、外部へ送信・保存することはありません。

- **タブ情報（`tabs`）**：タブ切替（`h`/`l`）、タブ検索 Omnibar（`T`）、複製・移動・ピン留め・閉じる操作
- **閲覧履歴（`history`）**：履歴検索 Omnibar（`o`）での候補表示
- **ブックマーク（`bookmarks`）**：ブックマーク検索 Omnibar（`b`）での候補表示
- **セッション情報（`sessions`）**：閉じたタブの復元（`X`）
- **クリップボード（`clipboardRead` / `clipboardWrite`）**：URL・タイトルのコピー（`yy`/`yl`）およびクリップボード内容を開く・検索する操作（`p`/`P`/`S`）
- **表示中ページの内容（`http://*/*`, `https://*/*`）**：スムーズスクロール、クリック可能要素へのリンクヒント描画、ページ内検索、Shadow DOM オーバーレイ表示

### 3. 収集しないデータ

- 個人識別情報（氏名・メールアドレス・アカウント情報等）
- アクセス解析・テレメトリ・クラッシュレポート
- 位置情報・決済情報・認証情報

### 4. 外部通信について

- 本拡張機能は開発者サーバーや広告・解析サービスと一切通信しません。
- オプション画面でユーザーが **任意の HTTPS URL を入力し「取得して適用」ボタンを手動クリックした場合に限り**、その URL へ設定ファイルの取得リクエストを送信します。取得した内容は SHA-256 ハッシュとともに `chrome.storage.local` にキャッシュされ、起動ごとの自動通信は行いません。

### 5. ユーザースクリプト機能（`chrome.userScripts`）について

本拡張機能は、ユーザー自身が記述または明示的に取り込んだカスタマイズ設定 JS を実行するために Chrome 公式の `chrome.userScripts` API を使用します。この機能は、ユーザーが Chrome の拡張機能詳細画面で「ユーザースクリプトを許可」を手動で有効にした場合にのみ動作します。開発者側が管理するリモートコードを自動取得・実行することはありません。

### 6. データの削除

保存されたデータ（カスタム設定・無効化サイト一覧）は、オプション画面の「デフォルトに戻す」ボタン、または本拡張機能のアンインストールによりいつでも完全に削除できます。

### 7. 第三者提供およびポリシー準拠

本拡張機能はいかなるユーザーデータも第三者へ販売・提供・共有しません。また、Chrome 拡張機能を通じてアクセスするデータの取り扱いは [Chrome Web Store ユーザーデータポリシー](https://developer.chrome.com/docs/webstore/program-policies/data-handling/)（Limited Use 要件を含む）に準拠します。

### 8. お問い合わせ

ご質問・ご要望は [GitHub Issues](https://github.com/hushin-sandbox/hush-surf/issues) までお願いします。

---

## English

### 1. Data Stored Locally

`hush-surf` stores the following preferences solely in your browser's local storage (`chrome.storage.local`). No data is transmitted to the developer or any third party.

| Data | Storage Location | Purpose |
|---|---|---|
| User-supplied custom configuration JS and metadata (source HTTPS URL, timestamp, SHA-256 hash, last error) | Browser local storage (`chrome.storage.local`) | Applying user-defined keybindings, search aliases, and per-site rules offline |
| Per-site disabled hostnames (toggled via `<Alt-s>`) | Browser local storage (`chrome.storage.local`) | Remembering websites where keyboard navigation is paused |

### 2. Data Accessed Locally on User Action

`hush-surf` accesses the following browser APIs **strictly on-device in response to explicit user keyboard shortcuts**. None of this data is logged, stored remotely, or shared externally:

- **Tabs (`tabs`)**: Switching tabs (`h`/`l`), tab search Omnibar (`T`), duplicating, moving, pinning, and closing tabs.
- **Browsing History (`history`)**: Searching history items inside the local Omnibar (`o`).
- **Bookmarks (`bookmarks`)**: Searching bookmarks inside the local Omnibar (`b`).
- **Recently Closed Sessions (`sessions`)**: Restoring the last closed tab (`X`).
- **Clipboard (`clipboardRead` / `clipboardWrite`)**: Copying the current page URL/title (`yy`/`yl`) and opening or searching clipboard text (`p`/`P`/`S`).
- **Active Webpage Content (`http://*/*`, `https://*/*`)**: Smooth scrolling, detecting clickable elements for link hints, in-page text search, and rendering isolated Shadow DOM overlays.

### 3. Data We Do NOT Collect

- Personally identifiable information (name, email address, account credentials)
- Analytics, telemetry, or usage tracking
- Location, financial, or health data

### 4. Network Communication

- `hush-surf` does not communicate with any developer-operated server, analytics endpoint, or third-party tracking service.
- The extension performs an outbound HTTPS `fetch` **only** when the user explicitly enters an `https://` URL on the Options page and clicks the manual fetch button to import their own configuration file. The fetched text is cached locally with its SHA-256 digest; no background or startup auto-fetching occurs.

### 5. User Scripts (`chrome.userScripts`)

`hush-surf` uses Chrome's official `chrome.userScripts` API solely to run user-authored or user-imported configuration scripts inside Chrome's `USER_SCRIPT` world. This capability is strictly opt-in and only runs after the user explicitly enables **"Allow User Scripts"** in Chrome's extension details page. The extension never loads or executes developer-hosted remote code.

### 6. Data Deletion

All locally stored data can be deleted at any time via the reset button in the extension's Options page or by uninstalling `hush-surf`.

### 7. Third-Party Sharing & Policy Compliance

We do not sell, transfer, or share any user data with third parties. All data handling complies with the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/data-handling/), including the Limited Use requirements.

### 8. Contact

If you have any questions, please open an issue at [GitHub Issues](https://github.com/hushin-sandbox/hush-surf/issues).
