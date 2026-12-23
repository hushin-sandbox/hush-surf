import type { RpcRequest, RpcResponse } from '../shared/protocol.ts';
import {
  enableDisabledHost,
  loadDisabledHosts,
  setStoredConfigError,
  toggleDisabledHost,
} from '../shared/storage.ts';
import type { BookmarkItemInfo, HistoryItemInfo, TabInfo } from '../shared/types.ts';
import { getExtensionStatus, syncScripts } from './script-manager.ts';

const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html';
let clipboardReadQueue: Promise<string> = Promise.resolve('');

async function hasOffscreenDocument(): Promise<boolean> {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH);
  const contexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl],
  });
  return contexts.length > 0;
}

function readClipboardViaOffscreen(): Promise<string> {
  const run = async (): Promise<string> => {
    const createdHere = !(await hasOffscreenDocument());
    if (createdHere) {
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_DOCUMENT_PATH,
        reasons: [chrome.offscreen.Reason.CLIPBOARD],
        justification: 'Read clipboard text for p / P / S commands.',
      });
    }
    try {
      const response = (await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'clipboard.read',
      })) as { ok: true; text: string } | { ok: false; error: string } | undefined;
      if (!response) {
        throw new Error('クリップボード読み取り用オフスクリーン応答がありません');
      }
      if (!response.ok) {
        throw new Error(response.error);
      }
      return response.text;
    } finally {
      if (createdHere) {
        await chrome.offscreen.closeDocument().catch(() => undefined);
      }
    }
  };

  const next = clipboardReadQueue.then(run, run);
  clipboardReadQueue = next;
  return next;
}

async function getCurrentTab(
  sender: chrome.runtime.MessageSender,
): Promise<chrome.tabs.Tab | undefined> {
  if (sender.tab?.id !== undefined) {
    return chrome.tabs.get(sender.tab.id);
  }
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  return active;
}

function toTabInfo(tab: chrome.tabs.Tab): TabInfo {
  return {
    id: tab.id ?? -1,
    title: tab.title ?? '',
    url: tab.url ?? '',
    active: Boolean(tab.active),
    pinned: Boolean(tab.pinned),
    index: tab.index,
    windowId: tab.windowId,
    favIconUrl: tab.favIconUrl,
  };
}

function flattenBookmarks(
  nodes: chrome.bookmarks.BookmarkTreeNode[],
  out: BookmarkItemInfo[],
): void {
  for (const node of nodes) {
    if (node.url) {
      out.push({ title: node.title || node.url, url: node.url });
    }
    if (node.children) {
      flattenBookmarks(node.children, out);
    }
  }
}

export async function handleRpcRequest(
  request: RpcRequest,
  sender: chrome.runtime.MessageSender,
): Promise<RpcResponse> {
  try {
    switch (request.type) {
      case 'tab.prev':
      case 'tab.next': {
        const current = await getCurrentTab(sender);
        if (!current) return { ok: true, data: null };
        const tabs = await chrome.tabs.query({ windowId: current.windowId });
        if (tabs.length <= 1) return { ok: true, data: null };
        const idx = tabs.findIndex((t) => t.id === current.id);
        if (idx === -1) return { ok: true, data: null };
        const delta = request.type === 'tab.next' ? 1 : -1;
        const target = tabs[(idx + delta + tabs.length) % tabs.length];
        if (target?.id !== undefined) {
          await chrome.tabs.update(target.id, { active: true });
        }
        return { ok: true, data: null };
      }

      case 'tab.first':
      case 'tab.last': {
        const current = await getCurrentTab(sender);
        if (!current) return { ok: true, data: null };
        const tabs = await chrome.tabs.query({ windowId: current.windowId });
        const target = request.type === 'tab.first' ? tabs[0] : tabs[tabs.length - 1];
        if (target?.id !== undefined) {
          await chrome.tabs.update(target.id, { active: true });
        }
        return { ok: true, data: null };
      }

      case 'tab.close': {
        const current = await getCurrentTab(sender);
        if (current?.id !== undefined) {
          await chrome.tabs.remove(current.id);
        }
        return { ok: true, data: null };
      }

      case 'tab.restore': {
        await chrome.sessions.restore();
        return { ok: true, data: null };
      }

      case 'tab.duplicate': {
        const current = await getCurrentTab(sender);
        if (current?.id !== undefined) {
          await chrome.tabs.duplicate(current.id);
        }
        return { ok: true, data: null };
      }

      case 'tab.moveLeft':
      case 'tab.moveRight': {
        const current = await getCurrentTab(sender);
        if (current?.id === undefined) return { ok: true, data: null };
        const tabs = await chrome.tabs.query({ windowId: current.windowId });
        const delta = request.type === 'tab.moveRight' ? 1 : -1;
        const nextIndex = (current.index + delta + tabs.length) % tabs.length;
        await chrome.tabs.move(current.id, { index: nextIndex });
        return { ok: true, data: null };
      }

      case 'tab.togglePin': {
        const current = await getCurrentTab(sender);
        if (current?.id === undefined) {
          return { ok: true, data: { pinned: false } };
        }
        const pinned = !current.pinned;
        await chrome.tabs.update(current.id, { pinned });
        return { ok: true, data: { pinned } };
      }

      case 'tab.closeLeft':
      case 'tab.closeRight': {
        const current = await getCurrentTab(sender);
        if (current?.id === undefined) {
          return { ok: true, data: { closedCount: 0 } };
        }
        const tabs = await chrome.tabs.query({ windowId: current.windowId });
        const toClose = tabs
          .filter((t) => {
            if (t.id === undefined || t.pinned) return false;
            return request.type === 'tab.closeLeft'
              ? t.index < current.index
              : t.index > current.index;
          })
          .map((t) => t.id as number);
        if (toClose.length > 0) {
          await chrome.tabs.remove(toClose);
        }
        return { ok: true, data: { closedCount: toClose.length } };
      }

      case 'tab.open': {
        const current = await getCurrentTab(sender);
        if (request.currentTab && current?.id !== undefined) {
          await chrome.tabs.update(current.id, { url: request.url });
        } else {
          await chrome.tabs.create({
            url: request.url,
            active: request.active ?? true,
            openerTabId: current?.id,
            index: current ? current.index + 1 : undefined,
            windowId: current?.windowId,
          });
        }
        return { ok: true, data: null };
      }

      case 'tab.activate': {
        if (request.windowId !== undefined) {
          await chrome.windows.update(request.windowId, { focused: true });
        }
        await chrome.tabs.update(request.tabId, { active: true });
        return { ok: true, data: null };
      }

      case 'tab.list': {
        const current = await getCurrentTab(sender);
        const queryInfo: chrome.tabs.QueryInfo =
          request.currentWindow && current
            ? { windowId: current.windowId }
            : {};
        const tabs = await chrome.tabs.query(queryInfo);
        return {
          ok: true,
          data: { tabs: tabs.filter((t) => t.id !== undefined).map(toTabInfo) },
        };
      }

      case 'bookmarks.search': {
        const limit = request.limit ?? 100;
        const trimmed = request.query.trim();
        let items: BookmarkItemInfo[] = [];
        if (trimmed) {
          const matched = await chrome.bookmarks.search(trimmed);
          items = matched
            .filter((b): b is chrome.bookmarks.BookmarkTreeNode & { url: string } => Boolean(b.url))
            .slice(0, limit)
            .map((b) => ({ title: b.title || b.url, url: b.url }));
        } else {
          const tree = await chrome.bookmarks.getTree();
          const all: BookmarkItemInfo[] = [];
          flattenBookmarks(tree, all);
          items = all.slice(0, limit);
        }
        return { ok: true, data: { items } };
      }

      case 'history.search': {
        const limit = request.limit ?? 80;
        const raw = await chrome.history.search({
          text: request.query.trim(),
          maxResults: Math.max(limit * 2, 100),
          startTime: 0,
        });
        const items: HistoryItemInfo[] = raw
          .filter((h): h is chrome.history.HistoryItem & { url: string } => Boolean(h.url))
          .map((h) => ({
            title: h.title || h.url,
            url: h.url,
            lastVisitTime: h.lastVisitTime ?? 0,
            visitCount: h.visitCount ?? 0,
          }));
        if (request.muOrder) {
          items.sort((a, b) => b.visitCount - a.visitCount || b.lastVisitTime - a.lastVisitTime);
        } else {
          items.sort((a, b) => b.lastVisitTime - a.lastVisitTime);
        }
        return { ok: true, data: { items: items.slice(0, limit) } };
      }

      case 'config.reload': {
        await setStoredConfigError(undefined);
        const status = await syncScripts();
        return { ok: true, data: { status } };
      }

      case 'config.getStatus': {
        const status = await getExtensionStatus();
        return { ok: true, data: { status } };
      }

      case 'config.reportError': {
        await setStoredConfigError(request.message);
        return { ok: true, data: null };
      }

      case 'site.getDisabled': {
        const hosts = await loadDisabledHosts();
        return {
          ok: true,
          data: { disabled: hosts.includes(request.host.toLowerCase()) },
        };
      }

      case 'site.toggleDisabled': {
        const disabled = await toggleDisabledHost(request.host);
        return { ok: true, data: { disabled } };
      }

      case 'site.listDisabled': {
        const hosts = await loadDisabledHosts();
        return { ok: true, data: { hosts } };
      }

      case 'site.enableHost': {
        const hosts = await enableDisabledHost(request.host);
        return { ok: true, data: { hosts } };
      }

      case 'clipboard.read': {
        const text = await readClipboardViaOffscreen();
        return { ok: true, data: { text } };
      }

      case 'options.open': {
        await chrome.runtime.openOptionsPage();
        return { ok: true, data: null };
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
}
