const SPECIAL_KEY_ALIASES: Record<string, string> = {
  esc: 'Esc',
  escape: 'Esc',
  enter: 'Enter',
  return: 'Enter',
  cr: 'Enter',
  tab: 'Tab',
  space: 'Space',
  ' ': 'Space',
  backspace: 'Backspace',
  bs: 'Backspace',
  delete: 'Delete',
  del: 'Delete',
  arrowup: 'ArrowUp',
  up: 'ArrowUp',
  arrowdown: 'ArrowDown',
  down: 'ArrowDown',
  arrowleft: 'ArrowLeft',
  left: 'ArrowLeft',
  arrowright: 'ArrowRight',
  right: 'ArrowRight',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
};

const MODIFIER_NAMES = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Process',
  'Dead',
  'Unidentified',
]);

function normalizeSpecialTag(rawInner: string): string | null {
  if (!rawInner) return null;

  // Handle modifiers like Ctrl-[, Alt-p, Ctrl-Shift-a, Shift-Tab
  const parts = rawInner.split('-');
  if (parts.length === 1) {
    const alias = SPECIAL_KEY_ALIASES[rawInner.toLowerCase()];
    return alias ? `<${alias}>` : null;
  }

  let ctrl = false;
  let alt = false;
  let meta = false;
  let shift = false;

  // Allow trailing '-' as the key itself (e.g. <Ctrl-->)
  let keyPart = parts[parts.length - 1] ?? '';
  let modEndIndex = parts.length - 1;
  if (keyPart === '' && parts.length >= 3) {
    keyPart = '-';
    modEndIndex = parts.length - 2;
  }

  for (let i = 0; i < modEndIndex; i += 1) {
    const mod = (parts[i] ?? '').toLowerCase();
    if (mod === 'ctrl' || mod === 'control' || mod === 'c') {
      ctrl = true;
    } else if (mod === 'alt' || mod === 'a') {
      alt = true;
    } else if (mod === 'meta' || mod === 'cmd' || mod === 'm') {
      meta = true;
    } else if (mod === 'shift' || mod === 's') {
      shift = true;
    } else {
      return null;
    }
  }

  if (!ctrl && !alt && !meta && !shift) {
    return null;
  }

  const normalizedKey =
    SPECIAL_KEY_ALIASES[keyPart.toLowerCase()] ??
    (keyPart.length === 1 ? keyPart : null);
  if (!normalizedKey) {
    return null;
  }

  return formatModifiedKey({ ctrl, alt, meta, shift, key: normalizedKey });
}

function formatModifiedKey(opts: {
  ctrl: boolean;
  alt: boolean;
  meta: boolean;
  shift: boolean;
  key: string;
}): string {
  const mods: string[] = [];
  if (opts.ctrl) mods.push('Ctrl');
  if (opts.alt) mods.push('Alt');
  if (opts.meta) mods.push('Meta');
  if (opts.shift) mods.push('Shift');
  if (mods.length === 0) {
    return opts.key.length === 1 ? opts.key : `<${opts.key}>`;
  }
  return `<${mods.join('-')}-${opts.key}>`;
}

/**
 * Parses a key sequence string such as "gg", "gx0", "<<", "<Alt-p>", "<Ctrl-[>"
 * into canonical key tokens.
 */
export function parseKeySequence(sequence: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < sequence.length) {
    const ch = sequence[i];
    if (ch === '<') {
      const closeIdx = sequence.indexOf('>', i + 1);
      if (closeIdx > i + 1) {
        const inner = sequence.slice(i + 1, closeIdx);
        const normalized = normalizeSpecialTag(inner);
        if (normalized) {
          tokens.push(normalized);
          i = closeIdx + 1;
          continue;
        }
      }
    }
    if (ch !== undefined) {
      tokens.push(ch);
    }
    i += 1;
  }
  return tokens;
}

export function serializeKeySequence(tokens: readonly string[]): string {
  return tokens.join('');
}

export function normalizeKeySequence(sequence: string): string {
  return serializeKeySequence(parseKeySequence(sequence));
}

export interface KeyEventLike {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  isComposing?: boolean;
  keyCode?: number;
}

/**
 * Normalizes a DOM KeyboardEvent into a canonical key token matching parseKeySequence.
 * Returns null if the event should be ignored (IME composition or modifier-only).
 */
export function normalizeKeyboardEvent(event: KeyEventLike): string | null {
  if (event.isComposing || event.keyCode === 229) {
    return null;
  }
  if (!event.key || MODIFIER_NAMES.has(event.key)) {
    return null;
  }

  const special = SPECIAL_KEY_ALIASES[event.key.toLowerCase()];
  if (special) {
    return formatModifiedKey({
      ctrl: event.ctrlKey,
      alt: event.altKey,
      meta: event.metaKey,
      shift: event.shiftKey,
      key: special,
    });
  }

  if (event.key.length === 1) {
    if (event.ctrlKey || event.altKey || event.metaKey) {
      // For letters with Ctrl/Alt/Meta, lowercase key when Shift is not held
      const key =
        !event.shiftKey && event.key >= 'A' && event.key <= 'Z'
          ? event.key.toLowerCase()
          : event.key;
      return formatModifiedKey({
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey,
        shift: event.shiftKey && !(key !== key.toLowerCase()),
        key,
      });
    }
    // Printable character without Ctrl/Alt/Meta: shift is already reflected in event.key (e.g. 'G', '{', '?')
    return event.key;
  }

  return null;
}
