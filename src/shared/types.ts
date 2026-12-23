export type CommandId =
  | 'scroll.down'
  | 'scroll.up'
  | 'scroll.halfPageDown'
  | 'scroll.halfPageUp'
  | 'scroll.top'
  | 'scroll.bottom'
  | 'hint.open'
  | 'hint.openNewTab'
  | 'hint.openBackground'
  | 'hint.openMultiple'
  | 'tab.prev'
  | 'tab.next'
  | 'tab.first'
  | 'tab.last'
  | 'tab.close'
  | 'tab.restore'
  | 'tab.duplicate'
  | 'tab.moveLeft'
  | 'tab.moveRight'
  | 'tab.togglePin'
  | 'tab.closeLeft'
  | 'tab.closeRight'
  | 'history.back'
  | 'history.forward'
  | 'page.reload'
  | 'page.prevLink'
  | 'page.nextLink'
  | 'page.arrowLeft'
  | 'page.arrowRight'
  | 'url.parent'
  | 'url.root'
  | 'input.focusFirst'
  | 'clipboard.copyUrl'
  | 'clipboard.copyTitle'
  | 'clipboard.openUrl'
  | 'clipboard.openUrlNewTab'
  | 'search.selectionOrClipboard'
  | 'omnibar.tabs'
  | 'omnibar.bookmarks'
  | 'omnibar.open'
  | 'omnibar.urls'
  | 'chrome.extensions'
  | 'chrome.options'
  | 'ui.help'
  | 'ui.toggleEnabled'
  | 'ui.find'
  | 'ui.findNext'
  | 'ui.findPrev';

export interface HushSurfSettings {
  scrollStepSize: number;
  smoothScroll: boolean;
  hintChars: string;
  hintAlign: 'left' | 'center' | 'right';
  nextLinkRegex: RegExp;
  prevLinkRegex: RegExp;
  historyMUOrder: boolean;
  defaultSearchUrl: string;
  keySequenceTimeoutMs: number;
}

export interface SearchAlias {
  alias: string;
  name: string;
  urlTemplate: string;
}

export type SiteMatcher = string | RegExp;

export type OmnibarMode = 'tabs' | 'bookmarks' | 'open' | 'urls' | 'search';

export interface OmnibarOptions {
  mode: OmnibarMode;
  alias?: string;
  tabbed?: boolean;
}

export interface TabInfo {
  id: number;
  title: string;
  url: string;
  active: boolean;
  pinned: boolean;
  index: number;
  windowId: number;
  favIconUrl?: string;
}

export interface HistoryItemInfo {
  title: string;
  url: string;
  lastVisitTime: number;
  visitCount: number;
}

export interface BookmarkItemInfo {
  title: string;
  url: string;
}

export interface StoredUserConfig {
  sourceType: 'none' | 'https' | 'local';
  sourceUrl?: string;
  code: string;
  sha256: string;
  updatedAt: string;
  lastError?: string;
}

export interface ExtensionStatus {
  userScriptsAvailable: boolean;
  activeMode: 'user_script' | 'fallback';
  config: StoredUserConfig;
}
