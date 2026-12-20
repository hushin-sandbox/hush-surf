const ARROW_KEY_CODES: Record<string, number> = {
  ArrowUp: 38,
  ArrowDown: 40,
  ArrowLeft: 37,
  ArrowRight: 39,
  Enter: 13,
};

export type SyntheticKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Enter';

export function sendSyntheticKey(key: SyntheticKey): void {
  const target = document.activeElement ?? document.body ?? document.documentElement;
  if (!target) return;
  const keyCode = ARROW_KEY_CODES[key] ?? 0;
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      code: key,
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true,
    }),
  );
}

function isVisibleElement(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
}

export function clickMatchingPageLink(regex: RegExp, rel: 'next' | 'prev'): boolean {
  // 1. Check semantic <a rel="next|prev"> or <link rel="next|prev">
  const anchorRel = document.querySelector<HTMLAnchorElement>(`a[rel~="${rel}"][href]`);
  if (anchorRel && isVisibleElement(anchorRel)) {
    anchorRel.click();
    return true;
  }

  const headLink = document.querySelector<HTMLLinkElement>(`link[rel~="${rel}"][href]`);
  if (headLink?.href) {
    window.location.href = headLink.href;
    return true;
  }

  // 2. Match visible links/buttons by text / aria-label / title
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>('a[href], button, [role="button"], [role="link"]'),
  );

  let bestEl: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of candidates) {
    if (!isVisibleElement(el)) continue;
    const text = (el.innerText || el.textContent || '').trim();
    const aria = el.getAttribute('aria-label')?.trim() ?? '';
    const title = el.getAttribute('title')?.trim() ?? '';
    const label = text || aria || title;
    if (!label || label.length > 80) continue;

    if (regex.test(text) || (aria && regex.test(aria)) || (title && regex.test(title))) {
      // Prefer concise pagination labels (e.g. "次へ", "Next", ">")
      const score = label.length;
      if (score < bestScore) {
        bestScore = score;
        bestEl = el;
      }
    }
  }

  if (bestEl) {
    bestEl.click();
    return true;
  }

  return false;
}

export function navigateToParentUrl(): void {
  const url = new URL(window.location.href);
  if (url.hash) {
    url.hash = '';
    window.location.href = url.href;
    return;
  }
  if (url.search) {
    url.search = '';
    window.location.href = url.href;
    return;
  }
  const pathname = url.pathname.replace(/\/+$/, '');
  if (!pathname || pathname === '/') {
    return;
  }
  const lastSlash = pathname.lastIndexOf('/');
  url.pathname = lastSlash <= 0 ? '/' : `${pathname.slice(0, lastSlash)}/`;
  window.location.href = url.href;
}

export function navigateToRootUrl(): void {
  window.location.href = `${window.location.origin}/`;
}

const NON_TEXT_INPUT_TYPES = new Set([
  'hidden',
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'file',
  'image',
  'range',
  'color',
]);

export function focusFirstInput(): boolean {
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(
      'input:not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly]), [contenteditable="true"], [contenteditable=""]',
    ),
  );

  for (const el of candidates) {
    if (el instanceof HTMLInputElement) {
      const type = (el.type || 'text').toLowerCase();
      if (NON_TEXT_INPUT_TYPES.has(type)) continue;
    }
    if (!isVisibleElement(el)) continue;
    el.focus();
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      el.select();
    }
    return true;
  }

  return false;
}
