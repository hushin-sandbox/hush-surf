import { formatSearchUrl } from '../../shared/matcher.ts';
import { callRpc } from '../rpc-client.ts';

function fallbackCopyText(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  return ok;
}

export async function copyTextToClipboard(text: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  if (!fallbackCopyText(text)) {
    throw new Error('クリップボードへのコピーに失敗しました');
  }
}

function fallbackCopyHtml(html: string): boolean {
  const container = document.createElement('div');
  container.innerHTML = html;
  container.style.position = 'fixed';
  container.style.top = '-9999px';
  container.style.left = '-9999px';
  document.body.appendChild(container);
  const range = document.createRange();
  range.selectNodeContents(container);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  const ok = document.execCommand('copy');
  sel?.removeAllRanges();
  document.body.removeChild(container);
  return ok;
}

export async function copyHtmlToClipboard(
  html: string,
  plainText: string,
): Promise<void> {
  try {
    if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  if (!fallbackCopyHtml(html)) {
    await copyTextToClipboard(plainText);
  }
}

export async function readTextFromClipboard(): Promise<string> {
  try {
    const res = await callRpc({ type: 'clipboard.read' });
    return res.text;
  } catch (rpcErr) {
    if (navigator.clipboard?.readText) {
      return navigator.clipboard.readText();
    }
    throw rpcErr instanceof Error
      ? rpcErr
      : new Error('クリップボードの読み取りがサポートされていません');
  }
}

export function looksLikeUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (/^(https?|chrome|file|about):\/\//i.test(trimmed)) return true;
  if (/^localhost(:\d+)?(\/|$)/i.test(trimmed)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(trimmed);
}

export function resolveUrlOrSearch(
  input: string,
  defaultSearchUrl: string,
): string {
  const trimmed = input.trim();
  if (looksLikeUrl(trimmed)) {
    if (/^[a-z]+:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return `https://${trimmed}`;
  }
  return formatSearchUrl(defaultSearchUrl, trimmed);
}
