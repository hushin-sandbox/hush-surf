import type { HushSurfSettings } from '../../shared/types.ts';
import { callRpc } from '../rpc-client.ts';
import { generateHintLabels } from './hints-core.ts';

export type HintMode = 'open' | 'newTab' | 'background' | 'multiple';

export interface HintTarget {
  label: string;
  element: HTMLElement;
  rect: DOMRect;
  opened: boolean;
}

const CLICKABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([type="hidden"]):not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[onclick]',
  '[tabindex]:not([tabindex="-1"])',
  'label[for]',
].join(',');

function collectFromRoot(root: Document | ShadowRoot, out: HTMLElement[]): void {
  const nodes = root.querySelectorAll<HTMLElement>(CLICKABLE_SELECTOR);
  for (const el of nodes) {
    out.push(el);
  }
  // Walk open shadow roots (skip our own hush-surf UI host)
  const all = root.querySelectorAll('*');
  for (const el of all) {
    if (el.id === 'hush-surf-shadow-host') continue;
    if (el.shadowRoot) {
      collectFromRoot(el.shadowRoot, out);
    }
  }
}

function getVisibleRect(el: HTMLElement): DOMRect | null {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) {
    return null;
  }

  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    parseFloat(style.opacity) === 0 ||
    style.pointerEvents === 'none'
  ) {
    return null;
  }

  return rect;
}

export function collectHintTargets(hintChars: string): HintTarget[] {
  const raw: HTMLElement[] = [];
  collectFromRoot(document, raw);

  const seen = new Set<HTMLElement>();
  const visible: Array<{ element: HTMLElement; rect: DOMRect }> = [];

  for (const el of raw) {
    if (seen.has(el)) continue;
    seen.add(el);
    const rect = getVisibleRect(el);
    if (!rect) continue;
    visible.push({ element: el, rect });
  }

  // Sort top-to-bottom, left-to-right for predictable hint labels
  visible.sort((a, b) => Math.round(a.rect.top - b.rect.top) || Math.round(a.rect.left - b.rect.left));

  const labels = generateHintLabels(visible.length, hintChars);
  return visible.map((item, idx) => ({
    label: labels[idx] ?? String(idx),
    element: item.element,
    rect: item.rect,
    opened: false,
  }));
}

function findAnchorHref(el: HTMLElement): string | null {
  const anchor = el.closest<HTMLAnchorElement>('a[href], area[href]');
  if (!anchor) return null;
  const href = anchor.href;
  if (!href || href.startsWith('javascript:')) return null;
  return href;
}

function isFocusableInput(el: HTMLElement): boolean {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    return true;
  }
  if (el instanceof HTMLInputElement) {
    const t = (el.type || 'text').toLowerCase();
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'image', 'file'].includes(t);
  }
  return el.isContentEditable;
}

export async function activateHintTarget(
  target: HintTarget,
  mode: HintMode,
  notify: (msg: string) => void,
): Promise<void> {
  const { element } = target;
  const href = findAnchorHref(element);

  if ((mode === 'newTab' || mode === 'background' || mode === 'multiple') && href) {
    await callRpc({
      type: 'tab.open',
      url: href,
      active: mode === 'newTab',
    });
    target.opened = true;
    if (mode === 'multiple') {
      notify(`Opened: ${href}`);
    }
    return;
  }

  if (isFocusableInput(element)) {
    element.focus();
    return;
  }

  element.focus({ preventScroll: true });
  element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true }));
  element.click();
}

export interface HintUiRenderer {
  render(targets: readonly HintTarget[], typed: string, align: HushSurfSettings['hintAlign']): void;
  clear(): void;
}

export class HintController {
  private active = false;
  private mode: HintMode = 'open';
  private targets: HintTarget[] = [];
  private typed = '';

  private readonly getSettings: () => HushSurfSettings;
  private readonly renderer: HintUiRenderer;
  private readonly notify: (message: string) => void;
  private readonly setModalHandler: (
    handler: ((event: KeyboardEvent) => boolean) | null,
  ) => void;

  constructor(
    getSettings: () => HushSurfSettings,
    renderer: HintUiRenderer,
    notify: (message: string) => void,
    setModalHandler: (
      handler: ((event: KeyboardEvent) => boolean) | null,
    ) => void,
  ) {
    this.getSettings = getSettings;
    this.renderer = renderer;
    this.notify = notify;
    this.setModalHandler = setModalHandler;
  }

  start(mode: HintMode): void {
    const settings = this.getSettings();
    const targets = collectHintTargets(settings.hintChars);
    if (targets.length === 0) {
      this.notify('クリック可能な要素が見つかりません');
      return;
    }

    this.active = true;
    this.mode = mode;
    this.targets = targets;
    this.typed = '';
    this.renderer.render(this.targets, this.typed, settings.hintAlign);
    this.setModalHandler((event) => this.handleKeyDown(event));
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    this.targets = [];
    this.typed = '';
    this.renderer.clear();
    this.setModalHandler(null);
  }

  private handleKeyDown(event: KeyboardEvent): boolean {
    if (!this.active) return false;
    if (event.isComposing || event.keyCode === 229) return true;

    const isEscape =
      event.key === 'Escape' || (event.ctrlKey && event.key === '[');
    if (isEscape) {
      event.preventDefault();
      event.stopPropagation();
      this.stop();
      return true;
    }

    if (event.key === 'Backspace') {
      event.preventDefault();
      event.stopPropagation();
      if (this.typed.length > 0) {
        this.typed = this.typed.slice(0, -1);
        this.renderer.render(this.targets, this.typed, this.getSettings().hintAlign);
      } else {
        this.stop();
      }
      return true;
    }

    if (event.ctrlKey || event.altKey || event.metaKey || event.key.length !== 1) {
      return true;
    }

    event.preventDefault();
    event.stopPropagation();

    const ch = event.key.toLowerCase();
    const nextTyped = this.typed + ch;
    const matching = this.targets.filter((t) => t.label.startsWith(nextTyped));

    if (matching.length === 0) {
      // Ignore stray key or exit if nothing matches
      if (this.mode !== 'multiple') {
        this.stop();
      } else {
        this.typed = '';
        this.renderer.render(this.targets, this.typed, this.getSettings().hintAlign);
      }
      return true;
    }

    this.typed = nextTyped;
    const exact = matching.find((t) => t.label === nextTyped);
    if (exact && matching.length === 1) {
      const currentMode = this.mode;
      void activateHintTarget(exact, currentMode, this.notify);
      if (currentMode === 'multiple') {
        this.typed = '';
        this.renderer.render(this.targets, this.typed, this.getSettings().hintAlign);
      } else {
        this.stop();
      }
      return true;
    }

    this.renderer.render(this.targets, this.typed, this.getSettings().hintAlign);
    return true;
  }
}
