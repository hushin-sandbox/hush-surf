import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { filterByTokens, parseOpenInput } from '../src/content/ui/omnibar-filter.ts';
import type { SearchAlias } from '../src/shared/types.ts';

describe('filterByTokens', () => {
  it('filters case-insensitively with space-separated AND tokens', () => {
    const items = [
      { title: 'GitHub - hush-surf', url: 'https://github.com/hushin/hush-surf' },
      { title: 'MDN Web Docs', url: 'https://developer.mozilla.org/ja/' },
      { title: 'Google Docs', url: 'https://docs.google.com/document/u/0/' },
    ];
    const matched = filterByTokens(items, 'mdn docs', (i) => `${i.title} ${i.url}`);
    assert.equal(matched.length, 1);
    assert.equal(matched[0]?.title, 'MDN Web Docs');
  });
});

describe('parseOpenInput', () => {
  const aliases = new Map<string, SearchAlias>([
    ['alc', { alias: 'alc', name: 'alc', urlTemplate: 'https://eow.alc.co.jp/search?q={0}' }],
    ['npm', { alias: 'npm', name: 'npm', urlTemplate: 'https://www.npmjs.com/search?q={0}' }],
  ]);
  const defaultSearch = 'https://www.google.com/search?q={0}';

  it('detects registered search alias followed by space', () => {
    const res = parseOpenInput('alc ubiquitous', aliases, defaultSearch);
    assert.equal(res?.kind, 'alias');
    if (res?.kind === 'alias') {
      assert.equal(res.alias.alias, 'alc');
      assert.equal(res.query, 'ubiquitous');
      assert.equal(res.url, 'https://eow.alc.co.jp/search?q=ubiquitous');
    }

    const trailingOnly = parseOpenInput('alc ', aliases, defaultSearch);
    assert.equal(trailingOnly?.kind, 'alias');
    if (trailingOnly?.kind === 'alias') {
      assert.equal(trailingOnly.alias.alias, 'alc');
      assert.equal(trailingOnly.query, '');
    }

    const padded = parseOpenInput('  alc   hello world  ', aliases, defaultSearch);
    assert.equal(padded?.kind, 'alias');
    if (padded?.kind === 'alias') {
      assert.equal(padded.query, 'hello world');
    }
  });

  it('detects direct URLs with or without protocol', () => {
    const res1 = parseOpenInput('https://example.com/a', aliases, defaultSearch);
    assert.deepEqual(res1, { kind: 'url', url: 'https://example.com/a' });

    const res2 = parseOpenInput('github.com/hushin', aliases, defaultSearch);
    assert.deepEqual(res2, { kind: 'url', url: 'https://github.com/hushin' });
  });

  it('falls back to default search query', () => {
    const res = parseOpenInput('chrome userScripts', aliases, defaultSearch);
    assert.equal(res?.kind, 'query');
    if (res?.kind === 'query') {
      assert.equal(
        res.searchUrl,
        'https://www.google.com/search?q=chrome%20userScripts',
      );
    }
  });
});
