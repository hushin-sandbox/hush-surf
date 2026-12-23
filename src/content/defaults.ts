import { formatSearchUrl } from '../shared/matcher.ts';
import type { HushSurfSettings, OmnibarOptions } from '../shared/types.ts';
import {
  copyTextToClipboard,
  readTextFromClipboard,
  resolveUrlOrSearch,
} from './actions/clipboard.ts';
import type { HintController } from './actions/hints.ts';
import {
  clickMatchingPageLink,
  focusFirstInput,
  navigateToParentUrl,
  navigateToRootUrl,
  sendSyntheticKey,
} from './actions/navigation.ts';
import {
  scrollByY,
  scrollHalfPage,
  scrollToBottom,
  scrollToTop,
} from './actions/scroll.ts';
import type { KeyRegistry } from './key-engine.ts';
import { callRpc } from './rpc-client.ts';

export function createDefaultSettings(): HushSurfSettings {
  return {
    scrollStepSize: 140,
    smoothScroll: true,
    hintChars: 'asdfgyuiowertnm',
    hintAlign: 'left',
    nextLinkRegex: /((forward|>>|next|次[のへ]|→)+)/i,
    prevLinkRegex: /((back|<<|prev(ious)?|前[のへ]|←)+)/i,
    historyMUOrder: false,
    defaultSearchUrl: 'https://www.google.com/search?q={0}',
    keySequenceTimeoutMs: 1000,
  };
}

export interface BuiltinDeps {
  settings: HushSurfSettings;
  hints: HintController;
  notify: (message: string) => void;
  openOmnibar: (opts: OmnibarOptions) => void;
  openHelp: () => void;
  toggleEnabled: () => Promise<void> | void;
  openFind: () => void;
  findNext: () => void;
  findPrev: () => void;
}

export function registerBuiltinCommandsAndDefaults(
  registry: KeyRegistry,
  deps: BuiltinDeps,
): void {
  const {
    settings,
    hints,
    notify,
    openOmnibar,
    openHelp,
    toggleEnabled,
    openFind,
    findNext,
    findPrev,
  } = deps;

  // --- Scroll ---
  registry.registerCommand({
    id: 'scroll.down',
    category: 'Scroll',
    description: '下にスクロール',
    handler: (ctx) => scrollByY(settings.scrollStepSize, settings.smoothScroll, ctx),
  });
  registry.registerCommand({
    id: 'scroll.up',
    category: 'Scroll',
    description: '上にスクロール',
    handler: (ctx) => scrollByY(-settings.scrollStepSize, settings.smoothScroll, ctx),
  });
  registry.registerCommand({
    id: 'scroll.halfPageDown',
    category: 'Scroll',
    description: '半画面下にスクロール',
    handler: (ctx) => scrollHalfPage(1, settings.smoothScroll, ctx),
  });
  registry.registerCommand({
    id: 'scroll.halfPageUp',
    category: 'Scroll',
    description: '半画面上にスクロール',
    handler: (ctx) => scrollHalfPage(-1, settings.smoothScroll, ctx),
  });
  registry.registerCommand({
    id: 'scroll.top',
    category: 'Scroll',
    description: 'ページ先頭へ移動',
    handler: () => scrollToTop(settings.smoothScroll),
  });
  registry.registerCommand({
    id: 'scroll.bottom',
    category: 'Scroll',
    description: 'ページ末尾へ移動',
    handler: () => scrollToBottom(settings.smoothScroll),
  });

  // --- Hints ---
  registry.registerCommand({
    id: 'hint.open',
    category: 'Hints',
    description: 'ヒントでリンクを開く / 要素をクリック',
    handler: () => hints.start('open'),
  });
  registry.registerCommand({
    id: 'hint.openNewTab',
    category: 'Hints',
    description: 'ヒントでリンクを新規アクティブタブで開く',
    handler: () => hints.start('newTab'),
  });
  registry.registerCommand({
    id: 'hint.openBackground',
    category: 'Hints',
    description: 'ヒントでリンクを新規バックグラウンドタブで開く',
    handler: () => hints.start('background'),
  });
  registry.registerCommand({
    id: 'hint.openMultiple',
    category: 'Hints',
    description: 'ヒントで複数リンクを連続してバックグラウンドで開く',
    handler: () => hints.start('multiple'),
  });

  // --- Tabs ---
  registry.registerCommand({
    id: 'tab.prev',
    category: 'Tabs',
    description: '前のタブへ移動',
    handler: async () => {
      await callRpc({ type: 'tab.prev' });
    },
  });
  registry.registerCommand({
    id: 'tab.next',
    category: 'Tabs',
    description: '次のタブへ移動',
    handler: async () => {
      await callRpc({ type: 'tab.next' });
    },
  });
  registry.registerCommand({
    id: 'tab.first',
    category: 'Tabs',
    description: '先頭タブへ移動',
    handler: async () => {
      await callRpc({ type: 'tab.first' });
    },
  });
  registry.registerCommand({
    id: 'tab.last',
    category: 'Tabs',
    description: '末尾タブへ移動',
    handler: async () => {
      await callRpc({ type: 'tab.last' });
    },
  });
  registry.registerCommand({
    id: 'tab.close',
    category: 'Tabs',
    description: '現在のタブを閉じる',
    handler: async () => {
      await callRpc({ type: 'tab.close' });
    },
  });
  registry.registerCommand({
    id: 'tab.restore',
    category: 'Tabs',
    description: '最後に閉じたタブを復元',
    handler: async () => {
      await callRpc({ type: 'tab.restore' });
    },
  });
  registry.registerCommand({
    id: 'tab.duplicate',
    category: 'Tabs',
    description: '現在のタブを複製',
    handler: async () => {
      await callRpc({ type: 'tab.duplicate' });
    },
  });
  registry.registerCommand({
    id: 'tab.moveLeft',
    category: 'Tabs',
    description: 'タブを左へ移動',
    handler: async () => {
      await callRpc({ type: 'tab.moveLeft' });
    },
  });
  registry.registerCommand({
    id: 'tab.moveRight',
    category: 'Tabs',
    description: 'タブを右へ移動',
    handler: async () => {
      await callRpc({ type: 'tab.moveRight' });
    },
  });
  registry.registerCommand({
    id: 'tab.togglePin',
    category: 'Tabs',
    description: 'タブのピン留めを切替',
    handler: async () => {
      const res = await callRpc({ type: 'tab.togglePin' });
      notify(res.pinned ? 'タブをピン留めしました' : 'タブのピン留めを解除しました');
    },
  });
  registry.registerCommand({
    id: 'tab.closeLeft',
    category: 'Tabs',
    description: '左側のタブをすべて閉じる（ピン留め保護）',
    handler: async () => {
      const res = await callRpc({ type: 'tab.closeLeft' });
      notify(`左側のタブを ${res.closedCount} 件閉じました`);
    },
  });
  registry.registerCommand({
    id: 'tab.closeRight',
    category: 'Tabs',
    description: '右側のタブをすべて閉じる（ピン留め保護）',
    handler: async () => {
      const res = await callRpc({ type: 'tab.closeRight' });
      notify(`右側のタブを ${res.closedCount} 件閉じました`);
    },
  });

  // --- Navigation ---
  registry.registerCommand({
    id: 'history.back',
    category: 'Navigation',
    description: '履歴を戻る',
    handler: () => window.history.back(),
  });
  registry.registerCommand({
    id: 'history.forward',
    category: 'Navigation',
    description: '履歴を進む',
    handler: () => window.history.forward(),
  });
  registry.registerCommand({
    id: 'page.reload',
    category: 'Navigation',
    description: 'ページを再読み込み',
    handler: () => window.location.reload(),
  });
  registry.registerCommand({
    id: 'page.prevLink',
    category: 'Navigation',
    description: '前のページリンクを開く',
    handler: () => {
      if (!clickMatchingPageLink(settings.prevLinkRegex, 'prev')) {
        notify('前のページリンクが見つかりません');
      }
    },
  });
  registry.registerCommand({
    id: 'page.nextLink',
    category: 'Navigation',
    description: '次のページリンクを開く',
    handler: () => {
      if (!clickMatchingPageLink(settings.nextLinkRegex, 'next')) {
        notify('次のページリンクが見つかりません');
      }
    },
  });
  registry.registerCommand({
    id: 'page.arrowLeft',
    category: 'Navigation',
    description: 'ArrowLeft キーを送信',
    handler: () => sendSyntheticKey('ArrowLeft'),
  });
  registry.registerCommand({
    id: 'page.arrowRight',
    category: 'Navigation',
    description: 'ArrowRight キーを送信',
    handler: () => sendSyntheticKey('ArrowRight'),
  });
  registry.registerCommand({
    id: 'url.parent',
    category: 'Navigation',
    description: 'URL の親階層へ移動',
    handler: () => navigateToParentUrl(),
  });
  registry.registerCommand({
    id: 'url.root',
    category: 'Navigation',
    description: 'URL のルートへ移動',
    handler: () => navigateToRootUrl(),
  });
  registry.registerCommand({
    id: 'input.focusFirst',
    category: 'Navigation',
    description: '最初の入力欄にフォーカス',
    handler: () => {
      if (!focusFirstInput()) {
        notify('フォーカス可能な入力欄が見つかりません');
      }
    },
  });

  // --- Clipboard & Search ---
  registry.registerCommand({
    id: 'clipboard.copyUrl',
    category: 'Clipboard',
    description: '現在の URL をコピー',
    handler: async () => {
      await copyTextToClipboard(window.location.href);
      notify(`Copied URL: ${window.location.href}`);
    },
  });
  registry.registerCommand({
    id: 'clipboard.copyTitle',
    category: 'Clipboard',
    description: '現在のページタイトルをコピー',
    handler: async () => {
      await copyTextToClipboard(document.title);
      notify(`Copied Title: ${document.title}`);
    },
  });
  registry.registerCommand({
    id: 'clipboard.openUrl',
    category: 'Clipboard',
    description: 'クリップボードの URL / テキストを現在タブで開く',
    handler: async () => {
      const text = (await readTextFromClipboard()).trim();
      if (!text) {
        notify('クリップボードが空です');
        return;
      }
      const url = resolveUrlOrSearch(text, settings.defaultSearchUrl);
      await callRpc({ type: 'tab.open', url, currentTab: true });
    },
  });
  registry.registerCommand({
    id: 'clipboard.openUrlNewTab',
    category: 'Clipboard',
    description: 'クリップボードの URL / テキストを新規タブで開く',
    handler: async () => {
      const text = (await readTextFromClipboard()).trim();
      if (!text) {
        notify('クリップボードが空です');
        return;
      }
      const url = resolveUrlOrSearch(text, settings.defaultSearchUrl);
      await callRpc({ type: 'tab.open', url, active: true });
    },
  });
  registry.registerCommand({
    id: 'search.selectionOrClipboard',
    category: 'Search',
    description: '選択テキストまたはクリップボードを既定検索エンジンで検索',
    handler: async () => {
      let query = window.getSelection()?.toString().trim() ?? '';
      if (!query) {
        try {
          query = (await readTextFromClipboard()).trim();
        } catch {
          query = '';
        }
      }
      if (!query) {
        notify('検索するテキストがありません');
        return;
      }
      const url = formatSearchUrl(settings.defaultSearchUrl, query);
      await callRpc({ type: 'tab.open', url, active: true });
    },
  });

  // --- Omnibar & UI ---
  registry.registerCommand({
    id: 'omnibar.tabs',
    category: 'Omnibar',
    description: '開いているタブを検索',
    handler: () => openOmnibar({ mode: 'tabs' }),
  });
  registry.registerCommand({
    id: 'omnibar.bookmarks',
    category: 'Omnibar',
    description: 'ブックマークを検索',
    handler: () => openOmnibar({ mode: 'bookmarks' }),
  });
  registry.registerCommand({
    id: 'omnibar.open',
    category: 'Omnibar',
    description: '履歴・URL・検索エイリアスを開く',
    handler: () => openOmnibar({ mode: 'open' }),
  });
  registry.registerCommand({
    id: 'omnibar.urls',
    category: 'Omnibar',
    description: 'URL を開く（タブ・ブックマーク・履歴・検索を統合）',
    handler: () => openOmnibar({ mode: 'urls', tabbed: true }),
  });
  registry.registerCommand({
    id: 'chrome.extensions',
    category: 'Chrome',
    description: '拡張機能管理 (chrome://extensions/) を開く',
    handler: async () => {
      await callRpc({ type: 'tab.open', url: 'chrome://extensions/', active: true });
    },
  });
  registry.registerCommand({
    id: 'chrome.options',
    category: 'Chrome',
    description: 'hush-surf 設定画面 (options.html) を開く',
    handler: async () => {
      await callRpc({ type: 'options.open' });
    },
  });
  registry.registerCommand({
    id: 'ui.help',
    category: 'UI',
    description: 'キーバインド一覧（ヘルプ）を表示',
    handler: () => openHelp(),
  });
  registry.registerCommand({
    id: 'ui.toggleEnabled',
    category: 'UI',
    description: 'このサイトで hush-surf の有効 / 無効を切替',
    handler: () => toggleEnabled(),
  });
  registry.registerCommand({
    id: 'ui.find',
    category: 'Find',
    description: 'ページ内検索を開く',
    handler: () => openFind(),
  });
  registry.registerCommand({
    id: 'ui.findNext',
    category: 'Find',
    description: '次の検索一致へ移動',
    handler: () => findNext(),
  });
  registry.registerCommand({
    id: 'ui.findPrev',
    category: 'Find',
    description: '前の検索一致へ移動',
    handler: () => findPrev(),
  });

  // --- Default Keybindings (opinionated hush-surf ergonomic layout) ---
  registry.bindDefault('j', 'scroll.down');
  registry.bindDefault('k', 'scroll.up');
  registry.bindDefault('d', 'scroll.halfPageDown');
  registry.bindDefault('u', 'scroll.halfPageUp');
  registry.bindDefault('gg', 'scroll.top');
  registry.bindDefault('G', 'scroll.bottom');

  registry.bindDefault('f', 'hint.open');
  registry.bindDefault('F', 'hint.openNewTab');
  registry.bindDefault('r', 'hint.openBackground');
  registry.bindDefault('C', 'hint.openBackground');
  registry.bindDefault('cf', 'hint.openMultiple');

  registry.bindDefault('h', 'tab.prev');
  registry.bindDefault('l', 'tab.next');
  registry.bindDefault('g0', 'tab.first');
  registry.bindDefault('g$', 'tab.last');
  registry.bindDefault('x', 'tab.close');
  registry.bindDefault('X', 'tab.restore');
  registry.bindDefault('yt', 'tab.duplicate');
  registry.bindDefault('<<', 'tab.moveLeft');
  registry.bindDefault('>>', 'tab.moveRight');
  registry.bindDefault('<Alt-p>', 'tab.togglePin');
  registry.bindDefault('gx0', 'tab.closeLeft');
  registry.bindDefault('gx$', 'tab.closeRight');

  registry.bindDefault('H', 'history.back');
  registry.bindDefault('L', 'history.forward');
  registry.bindDefault('R', 'page.reload');
  registry.bindDefault('{', 'page.prevLink');
  registry.bindDefault('}', 'page.nextLink');
  registry.bindDefault('[', 'page.arrowLeft');
  registry.bindDefault(']', 'page.arrowRight');
  registry.bindDefault('gu', 'url.parent');
  registry.bindDefault('gU', 'url.root');
  registry.bindDefault('gi', 'input.focusFirst');

  registry.bindDefault('yy', 'clipboard.copyUrl');
  registry.bindDefault('yl', 'clipboard.copyTitle');
  registry.bindDefault('p', 'clipboard.openUrl');
  registry.bindDefault('P', 'clipboard.openUrlNewTab');
  registry.bindDefault('S', 'search.selectionOrClipboard');

  registry.bindDefault('T', 'omnibar.tabs');
  registry.bindDefault('b', 'omnibar.bookmarks');
  registry.bindDefault('o', 'omnibar.open');
  registry.bindDefault('t', 'omnibar.urls');
  registry.bindDefault('ge', 'chrome.extensions');
  registry.bindDefault('gs', 'chrome.options');
  registry.bindDefault('?', 'ui.help');
  registry.bindDefault('<Alt-s>', 'ui.toggleEnabled');
  registry.bindDefault('/', 'ui.find');
  registry.bindDefault('n', 'ui.findNext');
  registry.bindDefault('N', 'ui.findPrev');
}
