import type { RpcRequest, RpcResponse, RpcResponseMap } from '../shared/protocol.ts';
import {
  computeSha256Hex,
  DEFAULT_STORED_CONFIG,
  saveStoredConfig,
} from '../shared/storage.ts';
import type { ExtensionStatus } from '../shared/types.ts';

function sendRpc<T extends RpcRequest>(
  request: T,
): Promise<RpcResponseMap[T['type']]> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(request, (response: RpcResponse<T['type']> | undefined) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message ?? 'RPC error'));
        return;
      }
      if (!response) {
        reject(new Error('No response from Service Worker'));
        return;
      }
      if (!response.ok) {
        reject(new Error(response.error));
        return;
      }
      resolve(response.data);
    });
  });
}

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

const modeBadge = getEl<HTMLDivElement>('mode-badge');
const userScriptsGuide = getEl<HTMLDivElement>('userscripts-guide');
const metaSource = getEl<HTMLElement>('meta-source');
const metaUrl = getEl<HTMLElement>('meta-url');
const metaUpdated = getEl<HTMLElement>('meta-updated');
const metaSize = getEl<HTMLElement>('meta-size');
const metaHash = getEl<HTMLElement>('meta-hash');
const configErrorBox = getEl<HTMLDivElement>('config-error-box');
const httpsUrlInput = getEl<HTMLInputElement>('https-url-input');
const fetchApplyBtn = getEl<HTMLButtonElement>('fetch-apply-btn');
const codeEditor = getEl<HTMLTextAreaElement>('code-editor');
const saveLocalBtn = getEl<HTMLButtonElement>('save-local-btn');
const resetBtn = getEl<HTMLButtonElement>('reset-btn');
const recheckBtn = getEl<HTMLButtonElement>('recheck-btn');
const disabledHostsList = getEl<HTMLUListElement>('disabled-hosts-list');
const toastEl = getEl<HTMLDivElement>('toast');

let toastTimer: number | null = null;

function showToast(message: string): void {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    toastEl.classList.add('hidden');
    toastTimer = null;
  }, 3200);
}

function formatSourceType(type: ExtensionStatus['config']['sourceType']): string {
  switch (type) {
    case 'https':
      return 'HTTPS 手動キャッシュ';
    case 'local':
      return 'ローカル編集';
    case 'none':
      return '未設定（デフォルトのみ）';
  }
}

function renderStatus(status: ExtensionStatus): void {
  if (status.userScriptsAvailable) {
    modeBadge.textContent = 'USER_SCRIPT モード（カスタム設定 有効）';
    modeBadge.className = 'badge ok';
    userScriptsGuide.classList.add('hidden');
  } else {
    modeBadge.textContent = 'フォールバックモード（デフォルトのみ・ユーザースクリプト未許可）';
    modeBadge.className = 'badge warn';
    userScriptsGuide.classList.remove('hidden');
  }

  const { config } = status;
  metaSource.textContent = formatSourceType(config.sourceType);
  metaUrl.textContent = config.sourceUrl || '-';
  metaUpdated.textContent = config.updatedAt
    ? new Date(config.updatedAt).toLocaleString('ja-JP')
    : '-';

  if (config.code) {
    const bytes = new TextEncoder().encode(config.code).length;
    const lines = config.code.split(/\r?\n/).length;
    metaSize.textContent = `${bytes.toLocaleString()} bytes (${lines} 行)`;
  } else {
    metaSize.textContent = '0 bytes';
  }

  metaHash.textContent = config.sha256 || '-';

  if (config.lastError) {
    configErrorBox.textContent = `直近の設定エラー:\n${config.lastError}`;
    configErrorBox.classList.remove('hidden');
  } else {
    configErrorBox.classList.add('hidden');
  }

  if (config.sourceUrl && !httpsUrlInput.value) {
    httpsUrlInput.value = config.sourceUrl;
  }
  codeEditor.value = config.code;
}

function renderDisabledHosts(hosts: readonly string[]): void {
  disabledHostsList.innerHTML = '';
  if (hosts.length === 0) {
    const li = document.createElement('li');
    li.className = 'host-list-empty';
    li.textContent = '無効化中のサイトはありません';
    disabledHostsList.appendChild(li);
    return;
  }

  for (const host of hosts) {
    const li = document.createElement('li');
    li.className = 'host-list-item';

    const span = document.createElement('span');
    span.textContent = host;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary';
    btn.textContent = '再有効化';
    btn.addEventListener('click', async () => {
      try {
        const res = await sendRpc({ type: 'site.enableHost', host });
        renderDisabledHosts(res.hosts);
        showToast(`${host} を再有効化しました`);
      } catch (err) {
        showToast(`更新エラー: ${err instanceof Error ? err.message : String(err)}`);
      }
    });

    li.append(span, btn);
    disabledHostsList.appendChild(li);
  }
}

async function refreshStatus(reloadScripts = false): Promise<void> {
  try {
    const [statusRes, disabledRes] = await Promise.all([
      sendRpc({ type: reloadScripts ? 'config.reload' : 'config.getStatus' }),
      sendRpc({ type: 'site.listDisabled' }),
    ]);
    renderStatus(statusRes.status);
    renderDisabledHosts(disabledRes.hosts);
  } catch (err) {
    showToast(`状態取得に失敗: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function suggestRawGithubUrl(url: URL): string | null {
  if (url.hostname === 'github.com') {
    const match = url.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
    if (match && match[1] && match[2] && match[3]) {
      return `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}`;
    }
  }
  return null;
}

function assertNotHtml(code: string, contentType: string | null, url?: URL): void {
  const trimmed = code.trim();
  const isHtmlType = Boolean(contentType && contentType.toLowerCase().includes('text/html'));
  const looksLikeHtml =
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<HTML') ||
    trimmed.startsWith('<');

  if (isHtmlType || looksLikeHtml) {
    const rawSuggestion = url ? suggestRawGithubUrl(url) : null;
    if (rawSuggestion) {
      throw new Error(
        `HTML ページが返されました。GitHub の Raw URL を使ってください:\n${rawSuggestion}`,
      );
    }
    throw new Error(
      '取得した内容が JavaScript ではなく HTML です（"<" で始まっています）。Raw JS ファイルの URL を指定してください。',
    );
  }
}

fetchApplyBtn.addEventListener('click', async () => {
  const rawUrl = httpsUrlInput.value.trim();
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    showToast('有効な URL を入力してください');
    return;
  }
  if (parsed.protocol !== 'https:') {
    showToast('セキュリティのため https:// URL のみ取得できます');
    return;
  }

  fetchApplyBtn.disabled = true;
  try {
    const response = await fetch(parsed.href, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }
    const code = await response.text();
    assertNotHtml(code, response.headers.get('content-type'), parsed);
    const sha256 = await computeSha256Hex(code);

    await saveStoredConfig({
      sourceType: 'https',
      sourceUrl: parsed.href,
      code,
      sha256,
      updatedAt: new Date().toISOString(),
      lastError: undefined,
    });

    const res = await sendRpc({ type: 'config.reload' });
    renderStatus(res.status);
    showToast('HTTPS から設定を取得して適用しました（既存タブはリロードで反映）');
  } catch (err) {
    showToast(`取得エラー: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    fetchApplyBtn.disabled = false;
  }
});

saveLocalBtn.addEventListener('click', async () => {
  saveLocalBtn.disabled = true;
  try {
    const code = codeEditor.value;
    if (code.trim()) {
      assertNotHtml(code, null);
    }
    const sha256 = code ? await computeSha256Hex(code) : '';
    const sourceUrl = httpsUrlInput.value.trim() || undefined;

    await saveStoredConfig({
      sourceType: code.trim() ? 'local' : 'none',
      sourceUrl,
      code,
      sha256,
      updatedAt: new Date().toISOString(),
      lastError: undefined,
    });

    const res = await sendRpc({ type: 'config.reload' });
    renderStatus(res.status);
    showToast('ローカル設定を保存して適用しました（既存タブはリロードで反映）');
  } catch (err) {
    showToast(`保存エラー: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    saveLocalBtn.disabled = false;
  }
});

resetBtn.addEventListener('click', async () => {
  if (!window.confirm('キャッシュされたカスタム設定をクリアしてデフォルトに戻しますか？')) {
    return;
  }
  resetBtn.disabled = true;
  try {
    await saveStoredConfig({ ...DEFAULT_STORED_CONFIG });
    httpsUrlInput.value = '';
    const res = await sendRpc({ type: 'config.reload' });
    renderStatus(res.status);
    showToast('設定をクリアしました');
  } catch (err) {
    showToast(`クリアに失敗: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    resetBtn.disabled = false;
  }
});

recheckBtn.addEventListener('click', async () => {
  recheckBtn.disabled = true;
  try {
    await refreshStatus(true);
    showToast('ランタイム状態を再確認しました');
  } finally {
    recheckBtn.disabled = false;
  }
});

void refreshStatus(false);
