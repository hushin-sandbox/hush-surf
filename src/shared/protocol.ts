import type {
  BookmarkItemInfo,
  ExtensionStatus,
  HistoryItemInfo,
  TabInfo,
} from './types.ts';

export type RpcRequest =
  | { type: 'tab.prev' }
  | { type: 'tab.next' }
  | { type: 'tab.first' }
  | { type: 'tab.last' }
  | { type: 'tab.close' }
  | { type: 'tab.restore' }
  | { type: 'tab.duplicate' }
  | { type: 'tab.moveLeft' }
  | { type: 'tab.moveRight' }
  | { type: 'tab.togglePin' }
  | { type: 'tab.closeLeft' }
  | { type: 'tab.closeRight' }
  | { type: 'tab.open'; url: string; active?: boolean; currentTab?: boolean }
  | { type: 'tab.activate'; tabId: number; windowId?: number }
  | { type: 'tab.list'; currentWindow?: boolean }
  | { type: 'bookmarks.search'; query: string; limit?: number }
  | { type: 'history.search'; query: string; limit?: number; muOrder?: boolean }
  | { type: 'config.reload' }
  | { type: 'config.getStatus' }
  | { type: 'config.reportError'; message: string }
  | { type: 'site.getDisabled'; host: string }
  | { type: 'site.toggleDisabled'; host: string }
  | { type: 'site.listDisabled' }
  | { type: 'site.enableHost'; host: string }
  | { type: 'clipboard.read' }
  | { type: 'options.open' };

export interface RpcResponseMap {
  'tab.prev': null;
  'tab.next': null;
  'tab.first': null;
  'tab.last': null;
  'tab.close': null;
  'tab.restore': null;
  'tab.duplicate': null;
  'tab.moveLeft': null;
  'tab.moveRight': null;
  'tab.togglePin': { pinned: boolean };
  'tab.closeLeft': { closedCount: number };
  'tab.closeRight': { closedCount: number };
  'tab.open': null;
  'tab.activate': null;
  'tab.list': { tabs: TabInfo[] };
  'bookmarks.search': { items: BookmarkItemInfo[] };
  'history.search': { items: HistoryItemInfo[] };
  'config.reload': { status: ExtensionStatus };
  'config.getStatus': { status: ExtensionStatus };
  'config.reportError': null;
  'site.getDisabled': { disabled: boolean };
  'site.toggleDisabled': { disabled: boolean };
  'site.listDisabled': { hosts: string[] };
  'site.enableHost': { hosts: string[] };
  'clipboard.read': { text: string };
  'options.open': null;
}

export type RpcResponse<K extends RpcRequest['type'] = RpcRequest['type']> =
  | { ok: true; data: RpcResponseMap[K] }
  | { ok: false; error: string };
