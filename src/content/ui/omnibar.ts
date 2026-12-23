import { formatSearchUrl } from '../../shared/matcher.ts';
import type {
  HushSurfSettings,
  OmnibarOptions,
  SearchAlias,
  TabInfo,
} from '../../shared/types.ts';
import { callRpc } from '../rpc-client.ts';
import {
  filterByTokens,
  mergeUnifiedUrlCandidates,
  parseOpenInput,
} from './omnibar-filter.ts';
import type { ShadowUiHost } from './shadow-host.ts';

interface OmnibarRow {
  tag?: string;
  title: string;
  subtitle: string;
  keepOpen?: boolean;
  onSelect: (openInNewTab: boolean) => Promise<void> | void;
}

export class OmnibarUi {
  private isOpen = false;
  private mode: OmnibarOptions['mode'] = 'open';
  private defaultNewTab = false;
  private activeAlias: SearchAlias | null = null;
  private rows: OmnibarRow[] = [];
  private selectedIndex = 0;
  private allTabs: TabInfo[] = [];
  private debounceTimer: number | null = null;
  private requestSeq = 0;
  private openSessionId = 0;

  private inputEl: HTMLInputElement | null = null;
  private listEl: HTMLUListElement | null = null;
  private badgeEl: HTMLSpanElement | null = null;

  private readonly host: ShadowUiHost;
  private readonly getSettings: () => HushSurfSettings;
  private readonly getAliases: () => ReadonlyMap<string, SearchAlias>;
  private readonly notify: (msg: string) => void;
  private readonly setModalHandler: (
    handler: ((event: KeyboardEvent) => boolean) | null,
  ) => void;

  constructor(
    host: ShadowUiHost,
    getSettings: () => HushSurfSettings,
    getAliases: () => ReadonlyMap<string, SearchAlias>,
    notify: (msg: string) => void,
    setModalHandler: (
      handler: ((event: KeyboardEvent) => boolean) | null,
    ) => void,
  ) {
    this.host = host;
    this.getSettings = getSettings;
    this.getAliases = getAliases;
    this.notify = notify;
    this.setModalHandler = setModalHandler;
  }

  open(options: OmnibarOptions): void {
    this.close();

    this.mode = options.mode;
    this.defaultNewTab = options.tabbed ?? (options.mode === 'urls');
    this.activeAlias = null;
    if (options.mode === 'search') {
      const alias = options.alias ? this.getAliases().get(options.alias) : undefined;
      if (!alias) {
        this.notify(`検索エイリアス "${options.alias ?? ''}" が見つかりません`);
        return;
      }
      this.activeAlias = alias;
    }

    this.openSessionId += 1;
    this.isOpen = true;
    this.rows = [];
    this.allTabs = [];
    this.selectedIndex = 0;

    const modalLayer = this.host.getLayers().modal;
    modalLayer.innerHTML = '';

    const backdrop = document.createElement('div');
    backdrop.className = 'hs-backdrop';
    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop) {
        this.close();
      }
    });

    const box = document.createElement('div');
    box.className = 'hs-omnibar';

    const header = document.createElement('div');
    header.className = 'hs-omnibar-header';

    const badge = document.createElement('span');
    badge.className = 'hs-omnibar-badge';
    badge.textContent = this.getBadgeLabel();
    this.badgeEl = badge;

    const input = document.createElement('input');
    input.className = 'hs-omnibar-input';
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = this.getPlaceholder();
    this.inputEl = input;

    input.addEventListener('input', () => {
      this.scheduleRefresh(input.value);
    });
    input.addEventListener('keydown', (e) => this.handleInputKeyDown(e));

    header.append(badge, input);

    const list = document.createElement('ul');
    list.className = 'hs-omnibar-list';
    this.listEl = list;

    const footer = document.createElement('div');
    footer.className = 'hs-omnibar-footer';
    const navHint = document.createElement('span');
    navHint.textContent = '↑↓ / Tab / Ctrl-n,p: 選択';
    const actionHint = document.createElement('span');
    actionHint.textContent = this.getFooterActionHint();
    footer.append(navHint, actionHint);

    box.append(header, list, footer);
    backdrop.appendChild(box);
    modalLayer.appendChild(backdrop);

    this.setModalHandler((event) => this.handleGlobalKeyDown(event));
    input.focus();

    void this.initialLoad();
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.openSessionId += 1;
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.host.getLayers().modal.innerHTML = '';
    this.inputEl = null;
    this.listEl = null;
    this.badgeEl = null;
    this.rows = [];
    this.allTabs = [];
    this.setModalHandler(null);
  }

  private getBadgeLabel(): string {
    switch (this.mode) {
      case 'tabs':
        return 'Tabs';
      case 'bookmarks':
        return 'Bookmarks';
      case 'search':
        return this.activeAlias ? `${this.activeAlias.alias}: ${this.activeAlias.name}` : 'Search';
      case 'open':
        return 'Open';
      case 'urls':
        return this.defaultNewTab ? 'URL (新規タブ)' : 'URL';
    }
  }

  private getPlaceholder(): string {
    switch (this.mode) {
      case 'tabs':
        return '開いているタブを絞り込み...';
      case 'bookmarks':
        return 'ブックマークを検索...';
      case 'search':
        return `${this.activeAlias?.name ?? ''} で検索...`;
      case 'open':
        return 'URL / 履歴 / エイリアス＋スペースで検索...';
      case 'urls':
        return 'URL / タブ / ブックマーク / 履歴 / 検索エイリアス...';
    }
  }

  private getFooterActionHint(): string {
    if (this.mode === 'tabs') {
      return 'Enter: タブ切替 / Esc: 閉じる';
    }
    if (this.defaultNewTab) {
      return 'Enter: 新規タブ / Shift+Enter: 現在タブ / Esc: 閉じる';
    }
    return 'Enter: 開く / Shift+Enter: 新規タブ / Esc: 閉じる';
  }

  private async initialLoad(): Promise<void> {
    const sessionId = this.openSessionId;
    if (this.mode === 'tabs' || this.mode === 'urls') {
      try {
        const res = await callRpc({ type: 'tab.list', currentWindow: false });
        if (sessionId !== this.openSessionId || !this.isOpen) return;
        this.allTabs = res.tabs;
      } catch (err) {
        if (sessionId === this.openSessionId && this.isOpen) {
          this.notify(err instanceof Error ? err.message : String(err));
        }
        return;
      }
    }
    if (sessionId !== this.openSessionId || !this.isOpen) return;
    await this.refresh(this.inputEl?.value ?? '');
  }

  private scheduleRefresh(value: string): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
    }
    const delay = this.mode === 'tabs' || this.mode === 'search' ? 0 : 90;
    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = null;
      void this.refresh(value);
    }, delay);
  }

  private appendAliasHelperRows(
    rows: OmnibarRow[],
    value: string,
    aliases: ReadonlyMap<string, SearchAlias>,
  ): void {
    if (value.trim().length > 0 && value.includes(' ')) return;
    const trimmed = value.trim().toLowerCase();
    for (const alias of aliases.values()) {
      if (
        !trimmed ||
        alias.alias.toLowerCase().startsWith(trimmed) ||
        alias.name.toLowerCase().includes(trimmed)
      ) {
        rows.push({
          tag: `alias:${alias.alias}`,
          title: `${alias.name} (${alias.alias} <検索語>)`,
          subtitle: alias.urlTemplate,
          keepOpen: true,
          onSelect: () => {
            if (this.inputEl) {
              this.inputEl.value = `${alias.alias} `;
              this.inputEl.focus();
              void this.refresh(this.inputEl.value);
            }
          },
        });
      }
    }
  }

  private async refresh(value: string): Promise<void> {
    if (!this.isOpen) return;
    const seq = ++this.requestSeq;
    const sessionId = this.openSessionId;
    const isStale = (): boolean =>
      seq !== this.requestSeq || sessionId !== this.openSessionId || !this.isOpen;

    let nextRows: OmnibarRow[] = [];

    try {
      if (this.mode === 'tabs') {
        const filtered = filterByTokens(
          this.allTabs,
          value,
          (t) => `${t.title} ${t.url}`,
        );
        nextRows = filtered.map((tab) => ({
          tag: tab.pinned ? 'PIN' : tab.active ? 'NOW' : undefined,
          title: tab.title || tab.url,
          subtitle: tab.url,
          onSelect: async () => {
            await callRpc({
              type: 'tab.activate',
              tabId: tab.id,
              windowId: tab.windowId,
            });
          },
        }));
      } else if (this.mode === 'bookmarks') {
        const res = await callRpc({ type: 'bookmarks.search', query: value, limit: 80 });
        if (isStale()) return;
        const filtered = filterByTokens(
          res.items,
          value,
          (b) => `${b.title} ${b.url}`,
        );
        nextRows = filtered.map((b) => ({
          tag: 'BM',
          title: b.title,
          subtitle: b.url,
          onSelect: async (openInNewTab) => {
            await callRpc({
              type: 'tab.open',
              url: b.url,
              currentTab: !openInNewTab,
              active: true,
            });
          },
        }));
      } else if (this.mode === 'search' && this.activeAlias) {
        const trimmed = value.trim();
        const alias = this.activeAlias;
        const url = formatSearchUrl(alias.urlTemplate, trimmed);
        nextRows = [
          {
            tag: alias.alias,
            title: trimmed ? `${alias.name}: ${trimmed}` : `${alias.name} で検索キーワードを入力`,
            subtitle: url,
            onSelect: async (openInNewTab) => {
              if (!trimmed) return;
              await callRpc({
                type: 'tab.open',
                url,
                currentTab: !openInNewTab,
                active: true,
              });
            },
          },
        ];
      } else if (this.mode === 'open') {
        const settings = this.getSettings();
        const aliases = this.getAliases();
        const parsed = parseOpenInput(value, aliases, settings.defaultSearchUrl);

        if (parsed?.kind === 'alias') {
          nextRows.push({
            tag: parsed.alias.alias,
            title: `${parsed.alias.name}: ${parsed.query || '(キーワード入力)'}`,
            subtitle: parsed.url,
            keepOpen: !parsed.query,
            onSelect: async (openInNewTab) => {
              if (!parsed.query) return;
              await callRpc({
                type: 'tab.open',
                url: parsed.url,
                currentTab: !openInNewTab,
                active: true,
              });
            },
          });
        } else {
          if (parsed?.kind === 'url') {
            nextRows.push({
              tag: 'URL',
              title: parsed.url,
              subtitle: '直接開く',
              onSelect: async (openInNewTab) => {
                await callRpc({
                  type: 'tab.open',
                  url: parsed.url,
                  currentTab: !openInNewTab,
                  active: true,
                });
              },
            });
          }

          const historyRes = await callRpc({
            type: 'history.search',
            query: value,
            limit: 50,
            muOrder: settings.historyMUOrder,
          });
          if (isStale()) return;

          const filteredHistory = filterByTokens(
            historyRes.items,
            value,
            (h) => `${h.title} ${h.url}`,
          );

          for (const item of filteredHistory) {
            nextRows.push({
              tag: 'HIST',
              title: item.title,
              subtitle: item.url,
              onSelect: async (openInNewTab) => {
                await callRpc({
                  type: 'tab.open',
                  url: item.url,
                  currentTab: !openInNewTab,
                  active: true,
                });
              },
            });
          }

          this.appendAliasHelperRows(nextRows, value, aliases);

          if (parsed?.kind === 'query') {
            const searchRow: OmnibarRow = {
              tag: 'SEARCH',
              title: `検索: ${parsed.query}`,
              subtitle: parsed.searchUrl,
              onSelect: async (openInNewTab) => {
                await callRpc({
                  type: 'tab.open',
                  url: parsed.searchUrl,
                  currentTab: !openInNewTab,
                  active: true,
                });
              },
            };
            if (filteredHistory.length === 0) {
              nextRows.unshift(searchRow);
            } else {
              nextRows.push(searchRow);
            }
          }
        }
      } else if (this.mode === 'urls') {
        const settings = this.getSettings();
        const aliases = this.getAliases();
        const parsed = parseOpenInput(value, aliases, settings.defaultSearchUrl);

        if (parsed?.kind === 'alias') {
          nextRows.push({
            tag: parsed.alias.alias,
            title: `${parsed.alias.name}: ${parsed.query || '(キーワード入力)'}`,
            subtitle: parsed.url,
            keepOpen: !parsed.query,
            onSelect: async (openInNewTab) => {
              if (!parsed.query) return;
              await callRpc({
                type: 'tab.open',
                url: parsed.url,
                currentTab: !openInNewTab,
                active: true,
              });
            },
          });
        } else {
          if (parsed?.kind === 'url') {
            nextRows.push({
              tag: 'URL',
              title: parsed.url,
              subtitle: '直接開く',
              onSelect: async (openInNewTab) => {
                await callRpc({
                  type: 'tab.open',
                  url: parsed.url,
                  currentTab: !openInNewTab,
                  active: true,
                });
              },
            });
          }

          const [bookmarksRes, historyRes] = await Promise.all([
            callRpc({ type: 'bookmarks.search', query: value, limit: 40 }),
            callRpc({
              type: 'history.search',
              query: value,
              limit: 50,
              muOrder: settings.historyMUOrder,
            }),
          ]);
          if (isStale()) return;

          const merged = mergeUnifiedUrlCandidates({
            query: value,
            tabs: this.allTabs,
            bookmarks: bookmarksRes.items,
            history: historyRes.items,
          });

          for (const candidate of merged) {
            if (candidate.kind === 'tab') {
              const { tab } = candidate;
              nextRows.push({
                tag: tab.pinned ? 'TAB ★' : 'TAB',
                title: tab.title || tab.url,
                subtitle: tab.url,
                onSelect: async () => {
                  await callRpc({
                    type: 'tab.activate',
                    tabId: tab.id,
                    windowId: tab.windowId,
                  });
                },
              });
            } else if (candidate.kind === 'bookmark') {
              const { item } = candidate;
              nextRows.push({
                tag: 'BM',
                title: item.title,
                subtitle: item.url,
                onSelect: async (openInNewTab) => {
                  await callRpc({
                    type: 'tab.open',
                    url: item.url,
                    currentTab: !openInNewTab,
                    active: true,
                  });
                },
              });
            } else {
              const { item } = candidate;
              nextRows.push({
                tag: 'HIST',
                title: item.title,
                subtitle: item.url,
                onSelect: async (openInNewTab) => {
                  await callRpc({
                    type: 'tab.open',
                    url: item.url,
                    currentTab: !openInNewTab,
                    active: true,
                  });
                },
              });
            }
          }

          this.appendAliasHelperRows(nextRows, value, aliases);

          if (parsed?.kind === 'query') {
            const searchRow: OmnibarRow = {
              tag: 'SEARCH',
              title: `検索: ${parsed.query}`,
              subtitle: parsed.searchUrl,
              onSelect: async (openInNewTab) => {
                await callRpc({
                  type: 'tab.open',
                  url: parsed.searchUrl,
                  currentTab: !openInNewTab,
                  active: true,
                });
              },
            };
            if (merged.length === 0) {
              nextRows.unshift(searchRow);
            } else {
              nextRows.push(searchRow);
            }
          }
        }
      }
    } catch (err) {
      if (!isStale()) {
        this.notify(err instanceof Error ? err.message : String(err));
      }
      return;
    }

    if (isStale()) return;
    this.rows = nextRows;
    this.selectedIndex = 0;
    this.renderList();
  }

  private renderList(): void {
    const list = this.listEl;
    if (!list) return;
    list.innerHTML = '';

    if (this.rows.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'hs-omnibar-empty';
      empty.textContent = '一致する候補がありません';
      list.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    this.rows.forEach((row, index) => {
      const li = document.createElement('li');
      li.className =
        index === this.selectedIndex ? 'hs-omnibar-item active' : 'hs-omnibar-item';
      li.addEventListener('mousedown', (e) => {
        e.preventDefault();
        this.selectedIndex = index;
        void this.activateSelected(e.shiftKey || e.ctrlKey || e.metaKey);
      });

      const topRow = document.createElement('div');
      topRow.className = 'hs-omnibar-item-row';

      if (row.tag) {
        const tag = document.createElement('span');
        tag.className = 'hs-omnibar-item-tag';
        tag.textContent = row.tag;
        topRow.appendChild(tag);
      }

      const title = document.createElement('span');
      title.className = 'hs-omnibar-item-title';
      title.textContent = row.title;
      topRow.appendChild(title);

      const sub = document.createElement('div');
      sub.className = 'hs-omnibar-item-url';
      sub.textContent = row.subtitle;

      li.append(topRow, sub);
      frag.appendChild(li);
    });

    list.appendChild(frag);
    this.scrollActiveIntoView();
  }

  private scrollActiveIntoView(): void {
    const activeEl = this.listEl?.children[this.selectedIndex];
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }

  private moveSelection(delta: number): void {
    if (this.rows.length === 0) return;
    this.selectedIndex = (this.selectedIndex + delta + this.rows.length) % this.rows.length;
    if (!this.listEl) return;
    Array.from(this.listEl.children).forEach((child, idx) => {
      child.classList.toggle('active', idx === this.selectedIndex);
    });
    this.scrollActiveIntoView();
  }

  private async activateSelected(toggleTarget: boolean): Promise<void> {
    const row = this.rows[this.selectedIndex];
    if (!row) return;
    const openInNewTab = this.defaultNewTab !== toggleTarget;
    if (!row.keepOpen) {
      this.close();
    }
    try {
      await row.onSelect(openInNewTab);
    } catch (err) {
      this.notify(err instanceof Error ? err.message : String(err));
    }
  }

  private handleInputKeyDown(event: KeyboardEvent): void {
    if (event.isComposing || event.keyCode === 229) {
      return;
    }

    if (event.key === 'Escape' || (event.ctrlKey && event.key === '[')) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      return;
    }

    if (
      event.key === 'ArrowDown' ||
      (event.key === 'Tab' && !event.shiftKey) ||
      (event.ctrlKey && event.key.toLowerCase() === 'n')
    ) {
      event.preventDefault();
      event.stopPropagation();
      this.moveSelection(1);
      return;
    }

    if (
      event.key === 'ArrowUp' ||
      (event.key === 'Tab' && event.shiftKey) ||
      (event.ctrlKey && event.key.toLowerCase() === 'p')
    ) {
      event.preventDefault();
      event.stopPropagation();
      this.moveSelection(-1);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      void this.activateSelected(event.shiftKey || event.ctrlKey || event.metaKey);
    }
  }

  private handleGlobalKeyDown(event: KeyboardEvent): boolean {
    if (!this.isOpen) return false;
    // Allow normal typing when focus is inside our shadow input
    const path = event.composedPath();
    if (this.inputEl && path.includes(this.inputEl)) {
      return true;
    }
    if (event.key === 'Escape' || (event.ctrlKey && event.key === '[')) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      return true;
    }
    event.stopPropagation();
    return true;
  }
}
