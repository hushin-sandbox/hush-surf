/**
 * Type declarations for hush-surf user configuration files.
 * Add `/// <reference path="./path/to/hush-surf-config.d.ts" />` and `// @ts-check`
 * at the top of your config JS for full editor autocompletion.
 */

type HushSurfCommandId =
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

interface HushSurfTabInfo {
  id: number;
  title: string;
  url: string;
  active: boolean;
  pinned: boolean;
  index: number;
  windowId: number;
  favIconUrl?: string;
}

interface HushSurfSiteScopeApi {
  bind(keys: string, commandId: HushSurfCommandId): void;
  mapKey(
    keys: string,
    description: string,
    handler: () => void | Promise<void>,
    opts?: { category?: string },
  ): void;
  /**
   * Unmap exact key bindings and any multi-key bindings starting with the given key prefix
   * (e.g. `unmap('g')` also unmaps `gg`, `g0`, `ge`, `gx0`, etc.).
   */
  unmap(keys: string | readonly string[]): void;
  disableAll(): void;
  disableAllExcept(keys: readonly string[]): void;
  onInit(callback: () => void): void;
}

interface HushSurfConfigApi {
  settings: {
    scrollStepSize: number;
    smoothScroll: boolean;
    hintChars: string;
    hintAlign: 'left' | 'center' | 'right';
    nextLinkRegex: RegExp;
    prevLinkRegex: RegExp;
    historyMUOrder: boolean;
    defaultSearchUrl: string;
    keySequenceTimeoutMs: number;
  };
  bind(keys: string, commandId: HushSurfCommandId): void;
  mapKey(
    keys: string,
    description: string,
    handler: () => void | Promise<void>,
    opts?: { category?: string },
  ): void;
  /**
   * Unmap exact key bindings and any multi-key bindings starting with the given key prefix
   * (e.g. `unmap('g')` also unmaps `gg`, `g0`, `ge`, `gx0`, etc.).
   */
  unmap(keys: string | readonly string[]): void;
  disableAllExcept(keys: readonly string[]): void;
  onSite(
    matcher: string | RegExp | ReadonlyArray<string | RegExp>,
    configure: (site: HushSurfSiteScopeApi) => void,
  ): void;
  addSearchAlias(alias: string, name: string, urlTemplate: string): void;
  removeSearchAlias(alias: string): void;
  openTab(
    url: string,
    opts?: { active?: boolean; currentTab?: boolean },
  ): Promise<void>;
  getTabs(opts?: { currentWindow?: boolean }): Promise<HushSurfTabInfo[]>;
  copyText(text: string, notice?: string): Promise<void>;
  copyHtml(html: string, plainText: string, notice?: string): Promise<void>;
  notify(message: string, durationMs?: number): void;
  sendKey(key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Enter'): void;
  openOmnibar(opts: {
    mode: 'tabs' | 'bookmarks' | 'open' | 'urls' | 'search';
    alias?: string;
    tabbed?: boolean;
  }): void;
}

declare const api: HushSurfConfigApi;
