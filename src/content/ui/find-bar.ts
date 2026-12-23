import type { ShadowUiHost } from './shadow-host.ts';

interface CssHighlightRegistryLike {
  set(name: string, highlight: unknown): void;
  delete(name: string): boolean;
}

interface CssWithHighlights {
  highlights?: CssHighlightRegistryLike;
}

type HighlightCtor = new (...ranges: Range[]) => unknown;

const HIGHLIGHT_STYLE_ID = 'hush-surf-find-highlight-style';

function ensureHighlightStyle(): void {
  if (document.getElementById(HIGHLIGHT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = HIGHLIGHT_STYLE_ID;
  style.textContent = `
::highlight(hush-surf-find) {
  background-color: #fde047;
  color: #111827;
}
::highlight(hush-surf-find-active) {
  background-color: #f97316;
  color: #ffffff;
}
`;
  (document.head ?? document.documentElement).appendChild(style);
}

function getHighlightApi(): {
  registry: CssHighlightRegistryLike;
  HighlightClass: HighlightCtor;
} | null {
  const cssObj = (globalThis as { CSS?: CssWithHighlights }).CSS;
  const HighlightClass = (globalThis as { Highlight?: HighlightCtor }).Highlight;
  if (!cssObj?.highlights || !HighlightClass) return null;
  return { registry: cssObj.highlights, HighlightClass };
}

function collectTextRanges(query: string): Range[] {
  const needle = query.toLowerCase();
  if (!needle || !document.body) return [];

  const ranges: Range[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') {
        return NodeFilter.FILTER_REJECT;
      }
      if (parent.closest('#hush-surf-shadow-host')) {
        return NodeFilter.FILTER_REJECT;
      }
      const style = window.getComputedStyle(parent);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let currentNode: Node | null;
  while ((currentNode = walker.nextNode())) {
    const text = currentNode.nodeValue ?? '';
    const lower = text.toLowerCase();
    let offset = 0;
    while (offset < lower.length) {
      const idx = lower.indexOf(needle, offset);
      if (idx === -1) break;
      const range = document.createRange();
      range.setStart(currentNode, idx);
      range.setEnd(currentNode, idx + needle.length);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        ranges.push(range);
      }
      offset = idx + needle.length;
    }
  }

  return ranges;
}

export class FindBarUi {
  private barOpen = false;
  private barEl: HTMLDivElement | null = null;
  private inputEl: HTMLInputElement | null = null;
  private countEl: HTMLSpanElement | null = null;
  private lastQuery = '';
  private matches: Range[] = [];
  private activeIndex = -1;

  private readonly host: ShadowUiHost;
  private readonly notify: (msg: string) => void;
  private readonly setModalHandler: (
    handler: ((event: KeyboardEvent) => boolean) | null,
  ) => void;

  constructor(
    host: ShadowUiHost,
    notify: (msg: string) => void,
    setModalHandler: (
      handler: ((event: KeyboardEvent) => boolean) | null,
    ) => void,
  ) {
    this.host = host;
    this.notify = notify;
    this.setModalHandler = setModalHandler;
  }

  open(): void {
    this.closeBar(false);
    this.barOpen = true;
    ensureHighlightStyle();

    const findLayer = this.host.getLayers().find;
    findLayer.innerHTML = '';

    const bar = document.createElement('div');
    bar.className = 'hs-find';
    this.barEl = bar;

    const prefix = document.createElement('span');
    prefix.className = 'hs-find-prefix';
    prefix.textContent = '/';

    const input = document.createElement('input');
    input.className = 'hs-find-input';
    input.type = 'text';
    input.value = this.lastQuery;
    input.placeholder = 'ページ内検索...';
    this.inputEl = input;

    const count = document.createElement('span');
    count.className = 'hs-find-count';
    count.textContent = '0/0';
    this.countEl = count;

    input.addEventListener('input', () => {
      this.runSearch(input.value, true);
    });

    input.addEventListener('keydown', (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape' || (e.ctrlKey && e.key === '[')) {
        e.preventDefault();
        e.stopPropagation();
        this.closeBar(true);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (this.matches.length > 0 && e.shiftKey) {
          this.jump(-1);
        } else if (this.matches.length === 0 && input.value.trim()) {
          this.runSearch(input.value, true);
        }
        // Confirm and keep highlights active for n / N navigation
        this.closeBar(false);
      }
    });

    bar.addEventListener('mousedown', (e) => {
      if (e.target !== input) {
        e.preventDefault();
        input.focus();
      }
    });

    input.addEventListener('blur', (e) => {
      if (!this.barOpen || !this.barEl) return;
      const nextTarget = e.relatedTarget;
      if (nextTarget instanceof Node && this.barEl.contains(nextTarget)) {
        return;
      }
      this.closeBar(false);
    });

    bar.append(prefix, input, count);
    findLayer.appendChild(bar);

    this.setModalHandler((event) => this.handleGlobalKeyDown(event));
    window.addEventListener('mousedown', this.handleOutsideMouseDown, true);
    input.focus();
    input.select();
    if (this.lastQuery) {
      this.runSearch(this.lastQuery, false);
    }
  }

  closeBar(clearHighlights: boolean): void {
    this.barOpen = false;
    window.removeEventListener('mousedown', this.handleOutsideMouseDown, true);
    this.host.getLayers().find.innerHTML = '';
    this.barEl = null;
    this.inputEl = null;
    this.countEl = null;
    this.setModalHandler(null);
    if (clearHighlights) {
      this.clearHighlights();
    }
  }

  clearHighlights(): void {
    this.matches = [];
    this.activeIndex = -1;
    const api = getHighlightApi();
    if (api) {
      api.registry.delete('hush-surf-find');
      api.registry.delete('hush-surf-find-active');
    }
  }

  clearHighlightsIfActive(): boolean {
    if (this.matches.length === 0) return false;
    this.clearHighlights();
    return true;
  }

  next(): void {
    if (this.matches.length === 0) {
      if (this.lastQuery) {
        this.runSearch(this.lastQuery, false);
      }
      if (this.matches.length === 0) {
        this.notify('検索候補がありません');
        return;
      }
    }
    this.jump(1);
  }

  prev(): void {
    if (this.matches.length === 0) {
      if (this.lastQuery) {
        this.runSearch(this.lastQuery, false);
      }
      if (this.matches.length === 0) {
        this.notify('検索候補がありません');
        return;
      }
    }
    this.jump(-1);
  }

  private runSearch(query: string, scrollToFirst: boolean): void {
    this.lastQuery = query;
    const trimmed = query;
    if (!trimmed) {
      this.clearHighlights();
      this.updateCount();
      return;
    }

    ensureHighlightStyle();
    this.matches = collectTextRanges(trimmed);
    this.activeIndex = this.matches.length > 0 ? 0 : -1;
    this.paintHighlights();
    this.updateCount();

    if (scrollToFirst && this.activeIndex >= 0) {
      this.scrollToActive();
    }
  }

  private jump(delta: 1 | -1): void {
    if (this.matches.length === 0) return;
    this.activeIndex =
      (this.activeIndex + delta + this.matches.length) % this.matches.length;
    this.paintHighlights();
    this.updateCount();
    this.scrollToActive();
    this.notify(`Find "${this.lastQuery}": ${this.activeIndex + 1}/${this.matches.length}`, );
  }

  private paintHighlights(): void {
    const api = getHighlightApi();
    if (!api) return;
    if (this.matches.length === 0) {
      api.registry.delete('hush-surf-find');
      api.registry.delete('hush-surf-find-active');
      return;
    }
    api.registry.set('hush-surf-find', new api.HighlightClass(...this.matches));
    const active = this.matches[this.activeIndex];
    if (active) {
      api.registry.set('hush-surf-find-active', new api.HighlightClass(active));
    }
  }

  private scrollToActive(): void {
    const active = this.matches[this.activeIndex];
    if (!active) return;
    const rect = active.getBoundingClientRect();
    const targetY = window.scrollY + rect.top - Math.floor(window.innerHeight * 0.35);
    window.scrollTo({ top: Math.max(0, targetY), behavior: 'instant' });
  }

  private updateCount(): void {
    if (!this.countEl) return;
    if (this.matches.length === 0) {
      this.countEl.textContent = '0/0';
    } else {
      this.countEl.textContent = `${this.activeIndex + 1}/${this.matches.length}`;
    }
  }

  private readonly handleOutsideMouseDown = (event: MouseEvent): void => {
    if (!this.barOpen || !this.barEl) return;
    if (!event.composedPath().includes(this.barEl)) {
      this.closeBar(false);
    }
  };

  private handleGlobalKeyDown(event: KeyboardEvent): boolean {
    if (!this.barOpen) return false;
    const path = event.composedPath();
    if (this.inputEl && path.includes(this.inputEl)) {
      return true;
    }
    if (event.key === 'Escape' || (event.ctrlKey && event.key === '[')) {
      event.preventDefault();
      event.stopPropagation();
      this.closeBar(true);
      return true;
    }
    event.stopPropagation();
    return true;
  }
}
