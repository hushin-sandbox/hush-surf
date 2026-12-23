import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createConfigApi } from '../src/content/config-api.ts';
import { createDefaultSettings } from '../src/content/defaults.ts';
import {
  getPendingCandidates,
  KeyEngine,
  KeyRegistry,
  matchKeyBuffer,
} from '../src/content/key-engine.ts';
import { normalizeKeyboardEvent, parseKeySequence } from '../src/shared/keys.ts';

describe('parseKeySequence', () => {
  it('parses plain multi-character sequences', () => {
    assert.deepEqual(parseKeySequence('gg'), ['g', 'g']);
    assert.deepEqual(parseKeySequence('gx0'), ['g', 'x', '0']);
    assert.deepEqual(parseKeySequence('g$'), ['g', '$']);
    assert.deepEqual(parseKeySequence(',z'), [',', 'z']);
    assert.deepEqual(parseKeySequence('=q'), ['=', 'q']);
  });

  it('does not misparse << or >> as special tags', () => {
    assert.deepEqual(parseKeySequence('<<'), ['<', '<']);
    assert.deepEqual(parseKeySequence('>>'), ['>', '>']);
  });

  it('parses modifier and special key tags', () => {
    assert.deepEqual(parseKeySequence('<Alt-p>'), ['<Alt-p>']);
    assert.deepEqual(parseKeySequence('<Ctrl-[>'), ['<Ctrl-[>']);
    assert.deepEqual(parseKeySequence('<Esc>'), ['<Esc>']);
    assert.deepEqual(parseKeySequence('<Shift-Tab>'), ['<Shift-Tab>']);
    assert.deepEqual(parseKeySequence('<Ctrl-->'), ['<Ctrl-->']);
    assert.deepEqual(parseKeySequence('<Ctrl-Shift-a>'), ['<Ctrl-Shift-a>']);
    assert.deepEqual(parseKeySequence('<Ctrl-Shift-A>'), ['<Ctrl-Shift-a>']);
    assert.deepEqual(parseKeySequence('<Ctrl-A>'), ['<Ctrl-Shift-a>']);
    assert.deepEqual(parseKeySequence('<Shift-a>'), ['A']);
    assert.deepEqual(parseKeySequence('<Shift-A>'), ['A']);
  });
});

describe('normalizeKeyboardEvent', () => {
  it('ignores IME composition and standalone modifier keys', () => {
    assert.equal(
      normalizeKeyboardEvent({ key: 'a', ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, isComposing: true }),
      null,
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'a', ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, keyCode: 229 }),
      null,
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'Shift', ctrlKey: false, altKey: false, metaKey: false, shiftKey: true }),
      null,
    );
  });

  it('normalizes printable and modified keys consistently with parseKeySequence', () => {
    assert.equal(
      normalizeKeyboardEvent({ key: 'j', ctrlKey: false, altKey: false, metaKey: false, shiftKey: false }),
      'j',
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'G', ctrlKey: false, altKey: false, metaKey: false, shiftKey: true }),
      'G',
    );
    assert.equal(
      normalizeKeyboardEvent({ key: '[', ctrlKey: true, altKey: false, metaKey: false, shiftKey: false }),
      '<Ctrl-[>',
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'p', ctrlKey: false, altKey: true, metaKey: false, shiftKey: false }),
      '<Alt-p>',
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'A', ctrlKey: true, altKey: false, metaKey: false, shiftKey: true }),
      '<Ctrl-Shift-a>',
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'a', ctrlKey: true, altKey: false, metaKey: false, shiftKey: false }),
      '<Ctrl-a>',
    );
  });

  it('normalizes macOS Option+letter events via event.code fallback', () => {
    assert.equal(
      normalizeKeyboardEvent({ key: 'ß', code: 'KeyS', ctrlKey: false, altKey: true, metaKey: false, shiftKey: false }),
      '<Alt-s>',
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'π', code: 'KeyP', ctrlKey: false, altKey: true, metaKey: false, shiftKey: false }),
      '<Alt-p>',
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'Í', code: 'KeyS', ctrlKey: false, altKey: true, metaKey: false, shiftKey: true }),
      '<Alt-Shift-s>',
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'Dead', code: 'KeyE', ctrlKey: false, altKey: true, metaKey: false, shiftKey: false }),
      '<Alt-e>',
    );
    assert.equal(
      normalizeKeyboardEvent({ key: 'Dead', code: 'KeyE', ctrlKey: false, altKey: false, metaKey: false, shiftKey: false }),
      null,
    );
  });
});

describe('KeyRegistry & matchKeyBuffer', () => {
  it('resolves prefix, exact, and site-specific overrides dynamically across URLs', () => {
    const registry = new KeyRegistry();
    registry.registerCommand({ id: 'scroll.down', category: 'Scroll', description: 'down', handler: () => {} });
    registry.registerCommand({ id: 'scroll.top', category: 'Scroll', description: 'top', handler: () => {} });
    registry.registerCommand({ id: 'tab.first', category: 'Tabs', description: 'first', handler: () => {} });
    registry.bindDefault('j', 'scroll.down');
    registry.bindDefault('gg', 'scroll.top');
    registry.bindDefault('g0', 'tab.first');

    registry.addSiteRule({
      matcher: 'https://docs.google.com/document/',
      bindings: new Map(),
      unmaps: new Set(),
      disableAllExcept: new Set(),
      onInitCallbacks: [],
    });

    registry.addSiteRule({
      matcher: 'mail.google.com',
      bindings: new Map(),
      unmaps: new Set(['j']),
      disableAllExcept: null,
      onInitCallbacks: [],
    });

    const normal = registry.resolveBindings('https://example.com/');
    assert.equal(matchKeyBuffer(['j'], normal).status, 'exact');
    assert.equal(matchKeyBuffer(['g'], normal).status, 'prefix');
    assert.equal(matchKeyBuffer(['g', 'g'], normal).status, 'exact');

    const gdocs = registry.resolveBindings('https://docs.google.com/document/d/123');
    assert.equal(gdocs.size, 0);

    const gmail = registry.resolveBindings('https://mail.google.com/mail/u/0/');
    assert.equal(matchKeyBuffer(['j'], gmail).status, 'none');
    assert.equal(matchKeyBuffer(['g', 'g'], gmail).status, 'exact');
  });

  it('keeps ui.toggleEnabled (<Alt-s>) available via getToggleBindings', () => {
    const registry = new KeyRegistry();
    registry.registerCommand({
      id: 'ui.toggleEnabled',
      category: 'UI',
      description: 'toggle',
      handler: () => {},
    });
    registry.bindDefault('<Alt-s>', 'ui.toggleEnabled');

    const toggleBindings = registry.getToggleBindings();
    assert.equal(matchKeyBuffer(['<Alt-s>'], toggleBindings).status, 'exact');
  });

  it('returns remaining candidates for a pending prefix', () => {
    const registry = new KeyRegistry();
    registry.registerCommand({ id: 'scroll.top', category: 'Scroll', description: '先頭へ', handler: () => {} });
    registry.registerCommand({ id: 'chrome.extensions', category: 'Chrome', description: '拡張機能', handler: () => {} });
    registry.registerCommand({ id: 'chrome.options', category: 'Chrome', description: '設定', handler: () => {} });
    registry.registerCommand({ id: 'tab.closeLeft', category: 'Tabs', description: '左を閉じる', handler: () => {} });
    registry.bindDefault('gg', 'scroll.top');
    registry.bindDefault('ge', 'chrome.extensions');
    registry.bindDefault('gs', 'chrome.options');
    registry.bindDefault('gx0', 'tab.closeLeft');

    const bindings = registry.resolveBindings('https://example.com/');
    const candidates = getPendingCandidates(['g'], bindings);
    assert.deepEqual(
      candidates.map((c) => c.remaining),
      ['e', 'g', 's', 'x0'],
    );
  });

  it('unmaps multi-key bindings matching the unmapped token prefix globally and per site', () => {
    const registry = new KeyRegistry();
    registry.registerCommand({ id: 'scroll.top', category: 'Scroll', description: 'top', handler: () => {} });
    registry.registerCommand({ id: 'scroll.bottom', category: 'Scroll', description: 'bottom', handler: () => {} });
    registry.registerCommand({ id: 'tab.first', category: 'Tabs', description: 'first', handler: () => {} });
    registry.registerCommand({ id: 'tab.closeLeft', category: 'Tabs', description: 'closeLeft', handler: () => {} });
    registry.registerCommand({ id: 'tab.moveLeft', category: 'Tabs', description: 'moveLeft', handler: () => {} });
    registry.registerCommand({ id: 'tab.togglePin', category: 'Tabs', description: 'togglePin', handler: () => {} });
    registry.registerCommand({ id: 'omnibar.open', category: 'Omnibar', description: 'open', handler: () => {} });

    registry.bindDefault('gg', 'scroll.top');
    registry.bindDefault('G', 'scroll.bottom');
    registry.bindDefault('g0', 'tab.first');
    registry.bindDefault('gx0', 'tab.closeLeft');
    registry.bindDefault('<<', 'tab.moveLeft');
    registry.bindDefault('<Alt-p>', 'tab.togglePin');
    registry.bindDefault('o', 'omnibar.open');

    const api = createConfigApi({
      settings: createDefaultSettings(),
      registry,
      searchAliases: new Map(),
      notify: () => {},
      openOmnibar: () => {},
    });

    api.mapKey('gS', 'Open Chrome settings', () => {});
    api.mapKey('oa', 'Search alc', () => {});
    api.mapKey('=g', 'Summarize with Gemini', () => {});

    api.onSite('www.youtube.com', (site) => {
      site.unmap(['g', '<']);
    });

    api.onSite('mail.google.com', (site) => {
      site.unmap(['o', 'gx']);
    });

    const yt = registry.resolveBindings('https://www.youtube.com/watch?v=abc');
    assert.equal(matchKeyBuffer(['g'], yt).status, 'none');
    assert.equal(matchKeyBuffer(['g', 'g'], yt).status, 'none');
    assert.equal(matchKeyBuffer(['g', '0'], yt).status, 'none');
    assert.equal(matchKeyBuffer(['g', 'x', '0'], yt).status, 'none');
    assert.equal(matchKeyBuffer(['g', 'S'], yt).status, 'none');
    assert.equal(matchKeyBuffer(['G'], yt).status, 'exact');
    assert.equal(matchKeyBuffer(['=', 'g'], yt).status, 'exact');
    assert.equal(matchKeyBuffer(['<', '<'], yt).status, 'none');
    // Unmapping '<' must not affect '<Alt-p>' because matching is token-based
    assert.equal(matchKeyBuffer(['<Alt-p>'], yt).status, 'exact');

    const gmail = registry.resolveBindings('https://mail.google.com/mail/u/0/');
    assert.equal(matchKeyBuffer(['o'], gmail).status, 'none');
    assert.equal(matchKeyBuffer(['o', 'a'], gmail).status, 'none');
    assert.equal(matchKeyBuffer(['g', 'x', '0'], gmail).status, 'none');
    assert.equal(matchKeyBuffer(['g', 'g'], gmail).status, 'exact');
  });

  it('allows re-binding a single key or sub-sequence after unmapping a prefix', () => {
    const registry = new KeyRegistry();
    registry.registerCommand({ id: 'scroll.top', category: 'Scroll', description: 'top', handler: () => {} });
    registry.registerCommand({ id: 'tab.first', category: 'Tabs', description: 'first', handler: () => {} });
    registry.bindDefault('gg', 'scroll.top');
    registry.bindDefault('g0', 'tab.first');

    const api = createConfigApi({
      settings: createDefaultSettings(),
      registry,
      searchAliases: new Map(),
      notify: () => {},
      openOmnibar: () => {},
    });

    api.onSite('example.com', (site) => {
      site.unmap('g');
      site.mapKey('g', 'Custom g', () => {});
    });

    const example = registry.resolveBindings('https://example.com/');
    assert.equal(matchKeyBuffer(['g'], example).status, 'exact');
    assert.equal(matchKeyBuffer(['g', 'g'], example).status, 'none');
    assert.equal(matchKeyBuffer(['g', '0'], example).status, 'none');

    // Global unmap also removes previously registered global bindings with that prefix
    api.mapKey('gS', 'Open Chrome settings', () => {});
    api.unmap('g');
    api.bind('gg', 'scroll.top');

    const other = registry.resolveBindings('https://other.example/');
    assert.equal(matchKeyBuffer(['g', 'g'], other).status, 'exact');
    assert.equal(matchKeyBuffer(['g', '0'], other).status, 'none');
    assert.equal(matchKeyBuffer(['g', 'S'], other).status, 'none');
  });
});

describe('KeyEngine escape handler', () => {
  it('invokes escapeHandler on Esc/Ctrl-[ only when no sequence is pending and clears highlights once', () => {
    const prevWindow = globalThis.window;
    const prevDocument = globalThis.document;
    const prevElement = globalThis.Element;
    const prevHTMLElement = globalThis.HTMLElement;

    let keydownListener: ((e: KeyboardEvent) => void) | null = null;
    class DummyElement {}
    class DummyHTMLElement extends DummyElement {}

    Object.assign(globalThis, {
      Element: DummyElement,
      HTMLElement: DummyHTMLElement,
      document: {
        readyState: 'complete',
        activeElement: null,
      },
      window: {
        location: { href: 'https://example.com/' },
        addEventListener(type: string, fn: (e: KeyboardEvent) => void) {
          if (type === 'keydown') keydownListener = fn;
        },
        setTimeout: globalThis.setTimeout.bind(globalThis),
        clearTimeout: globalThis.clearTimeout.bind(globalThis),
      },
    });

    try {
      const registry = new KeyRegistry();
      registry.registerCommand({ id: 'scroll.top', category: 'Scroll', description: 'top', handler: () => {} });
      registry.bindDefault('gg', 'scroll.top');

      const engine = new KeyEngine(registry, () => 1000, () => {});
      let highlightsActive = true;
      let clearedCount = 0;
      engine.setEscapeHandler(() => {
        if (!highlightsActive) return false;
        highlightsActive = false;
        clearedCount += 1;
        return true;
      });
      engine.start();
      assert.ok(keydownListener);

      const dispatch = (key: string, ctrlKey = false) => {
        let prevented = false;
        let stopped = false;
        keydownListener!({
          key,
          ctrlKey,
          altKey: false,
          metaKey: false,
          shiftKey: false,
          repeat: false,
          composedPath: () => [],
          preventDefault: () => {
            prevented = true;
          },
          stopPropagation: () => {
            stopped = true;
          },
        } as unknown as KeyboardEvent);
        return { prevented, stopped };
      };

      // Pending prefix: first Esc cancels the prefix without clearing highlights
      dispatch('g');
      const cancelPrefix = dispatch('Escape');
      assert.equal(cancelPrefix.prevented, true);
      assert.equal(clearedCount, 0);
      assert.equal(highlightsActive, true);

      // Next Esc clears active highlights and consumes the event
      const clearHighlights = dispatch('Escape');
      assert.equal(clearHighlights.prevented, true);
      assert.equal(clearHighlights.stopped, true);
      assert.equal(clearedCount, 1);
      assert.equal(highlightsActive, false);

      // Once highlights are gone, Esc passes through to the page
      const passThrough = dispatch('Escape');
      assert.equal(passThrough.prevented, false);
      assert.equal(passThrough.stopped, false);
    } finally {
      Object.assign(globalThis, {
        window: prevWindow,
        document: prevDocument,
        Element: prevElement,
        HTMLElement: prevHTMLElement,
      });
    }
  });
});
