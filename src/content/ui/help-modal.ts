import type { KeyBinding } from '../key-engine.ts';
import type { ShadowUiHost } from './shadow-host.ts';

export class HelpModalUi {
  private isOpen = false;
  private filterInput: HTMLInputElement | null = null;
  private bodyEl: HTMLDivElement | null = null;
  private allBindings: KeyBinding[] = [];

  private readonly host: ShadowUiHost;
  private readonly setModalHandler: (
    handler: ((event: KeyboardEvent) => boolean) | null,
  ) => void;

  constructor(
    host: ShadowUiHost,
    setModalHandler: (
      handler: ((event: KeyboardEvent) => boolean) | null,
    ) => void,
  ) {
    this.host = host;
    this.setModalHandler = setModalHandler;
  }

  open(bindings: ReadonlyMap<string, KeyBinding>): void {
    this.close();
    this.isOpen = true;
    this.allBindings = Array.from(bindings.values());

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
    box.className = 'hs-help';

    const header = document.createElement('div');
    header.className = 'hs-help-header';

    const title = document.createElement('div');
    title.className = 'hs-help-title';
    title.textContent = `hush-surf キーバインド一覧 (${this.allBindings.length})`;

    const filterInput = document.createElement('input');
    filterInput.className = 'hs-help-filter';
    filterInput.type = 'text';
    filterInput.placeholder = 'キーや説明で絞り込み... (Esc で閉じる)';
    filterInput.addEventListener('input', () => {
      this.renderBody(filterInput.value);
    });
    filterInput.addEventListener('keydown', (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape' || (e.ctrlKey && e.key === '[')) {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    });
    this.filterInput = filterInput;

    header.append(title, filterInput);

    const body = document.createElement('div');
    body.className = 'hs-help-body';
    this.bodyEl = body;

    box.append(header, body);
    backdrop.appendChild(box);
    modalLayer.appendChild(backdrop);

    this.renderBody('');
    this.setModalHandler((event) => this.handleGlobalKeyDown(event));

    requestAnimationFrame(() => {
      filterInput.focus();
    });
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.host.getLayers().modal.innerHTML = '';
    this.filterInput = null;
    this.bodyEl = null;
    this.allBindings = [];
    this.setModalHandler(null);
  }

  private renderBody(filter: string): void {
    const body = this.bodyEl;
    if (!body) return;
    body.innerHTML = '';

    const q = filter.trim().toLowerCase();
    const filtered = q
      ? this.allBindings.filter(
          (b) =>
            b.sequence.toLowerCase().includes(q) ||
            b.description.toLowerCase().includes(q) ||
            b.category.toLowerCase().includes(q),
        )
      : this.allBindings;

    const grouped = new Map<string, KeyBinding[]>();
    for (const binding of filtered) {
      const list = grouped.get(binding.category) ?? [];
      list.push(binding);
      grouped.set(binding.category, list);
    }

    const frag = document.createDocumentFragment();
    for (const [category, items] of grouped) {
      const section = document.createElement('div');
      section.className = 'hs-help-section';

      const heading = document.createElement('h3');
      heading.textContent = category;
      section.appendChild(heading);

      for (const item of items) {
        const row = document.createElement('div');
        row.className = 'hs-help-row';

        const keyEl = document.createElement('span');
        keyEl.className = 'hs-help-key';
        keyEl.textContent = item.sequence;

        const descEl = document.createElement('span');
        descEl.className = 'hs-help-desc';
        descEl.textContent = item.description;

        if (item.siteSpecific) {
          const badge = document.createElement('span');
          badge.className = 'hs-help-site-badge';
          badge.textContent = 'Site';
          descEl.appendChild(badge);
        }

        row.append(keyEl, descEl);
        section.appendChild(row);
      }

      frag.appendChild(section);
    }

    body.appendChild(frag);
  }

  private handleGlobalKeyDown(event: KeyboardEvent): boolean {
    if (!this.isOpen) return false;
    const path = event.composedPath();
    if (this.filterInput && path.includes(this.filterInput)) {
      return true;
    }
    if (
      event.key === 'Escape' ||
      event.key === '?' ||
      (event.ctrlKey && event.key === '[')
    ) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      return true;
    }
    return true;
  }
}
