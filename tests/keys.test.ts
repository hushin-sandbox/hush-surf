import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getPendingCandidates,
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
});
