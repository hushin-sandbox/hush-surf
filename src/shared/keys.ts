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

  const alias = SPECIAL_KEY_ALIASES[keyPart.toLowerCase()];
  if (alias) {
    return formatModifiedKey({ ctrl, alt, meta, shift, key: alias });
  }
  if (keyPart.length !== 1) {
    return null;
  }

  const isAsciiLetter =
    (keyPart >= 'a' && keyPart <= 'z') || (keyPart >= 'A' && keyPart <= 'Z');
  if (isAsciiLetter) {
    if (!ctrl && !alt && !meta && shift) {
      return keyPart.toUpperCase();
    }
    const isUpper = keyPart >= 'A' && keyPart <= 'Z';
    return formatModifiedKey({
      ctrl,
      alt,
      meta,
      shift: shift || isUpper,
      key: keyPart.toLowerCase(),
    });
  }

  return formatModifiedKey({ ctrl, alt, meta, shift, key: keyPart });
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
  code?: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  isComposing?: boolean;
  keyCode?: number;
}

function extractAltFallbackKey(code?: string): string | null {
  if (!code) return null;
  if (code.length === 4 && code.startsWith('Key')) {
    const ch = code[3]!;
    if (ch >= 'A' && ch <= 'Z') return ch.toLowerCase();
  }
  if (code.length === 6 && code.startsWith('Digit')) {
    const ch = code[5]!;
    if (ch >= '0' && ch <= '9') return ch;
  }
  return null;
}

/**
 * Normalizes a DOM KeyboardEvent into a canonical key token matching parseKeySequence.
 * Returns null if the event should be ignored (IME composition or modifier-only).
 */
export function normalizeKeyboardEvent(event: KeyEventLike): string | null {
  if (event.isComposing || event.keyCode === 229) {
    return null;
  }
  if (!event.key) {
    return null;
  }
  if (event.key === 'Dead' && event.altKey) {
    const fallback = extractAltFallbackKey(event.code);
    if (fallback) {
      return formatModifiedKey({
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey,
        shift: event.shiftKey,
        key: fallback,
      });
    }
  }
  if (MODIFIER_NAMES.has(event.key)) {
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
      let rawKey = event.key;
      if (event.altKey && !/^[\x20-\x7e]$/.test(rawKey)) {
        rawKey = extractAltFallbackKey(event.code) ?? rawKey;
      }
      const isAsciiLetter =
        (rawKey >= 'a' && rawKey <= 'z') || (rawKey >= 'A' && rawKey <= 'Z');
      const key = isAsciiLetter ? rawKey.toLowerCase() : rawKey;
      return formatModifiedKey({
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey,
        shift: event.shiftKey,
        key,
      });
    }
    // Printable character without Ctrl/Alt/Meta: shift is already reflected in event.key (e.g. 'G', '{', '?')
    return event.key;
  }

  return null;
}
