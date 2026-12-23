import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  filterByTokens,
  mergeUnifiedUrlCandidates,
  parseOpenInput,
} from '../src/content/ui/omnibar-filter.ts';
import type {
  BookmarkItemInfo,
  HistoryItemInfo,
  SearchAlias,
  TabInfo,
} from '../src/shared/types.ts';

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

describe('mergeUnifiedUrlCandidates', () => {
  const makeTab = (id: number, title: string, url: string): TabInfo => ({
    id,
    title,
    url,
    active: false,
    pinned: false,
    index: id,
    windowId: 1,
  });

  const makeBookmark = (title: string, url: string): BookmarkItemInfo => ({
    title,
    url,
  });

  const makeHistory = (title: string, url: string): HistoryItemInfo => ({
    title,
    url,
    lastVisitTime: 1000,
    visitCount: 1,
  });

  it('orders open tabs before bookmarks before history', () => {
    const res = mergeUnifiedUrlCandidates({
      query: '',
      tabs: [makeTab(1, 'Open Tab', 'https://tab.example.com')],
      bookmarks: [makeBookmark('Saved Bookmark', 'https://bm.example.com')],
      history: [makeHistory('Visited Page', 'https://hist.example.com')],
    });

    assert.deepEqual(
      res.map((c) => c.kind),
      ['tab', 'bookmark', 'history'],
    );
  });

  it('deduplicates bookmark and history URLs already seen while keeping distinct open tabs', () => {
    const sharedUrl = 'https://github.com/hushin/hush-surf';
    const bmUrl = 'https://developer.mozilla.org/ja/';

    const res = mergeUnifiedUrlCandidates({
      query: '',
      tabs: [
        makeTab(1, 'hush-surf tab 1', sharedUrl),
        makeTab(2, 'hush-surf tab 2', sharedUrl),
      ],
      bookmarks: [
        makeBookmark('hush-surf bookmark', sharedUrl),
        makeBookmark('MDN', bmUrl),
        makeBookmark('MDN duplicate', bmUrl),
      ],
      history: [
        makeHistory('hush-surf history', sharedUrl),
        makeHistory('MDN history', bmUrl),
        makeHistory('Unique history', 'https://example.com/unique'),
      ],
    });

    assert.deepEqual(
      res.map((c) =>
        c.kind === 'tab' ? `tab:${c.tab.id}:${c.tab.url}` : `${c.kind}:${c.item.url}`,
      ),
      [
        `tab:1:${sharedUrl}`,
        `tab:2:${sharedUrl}`,
        `bookmark:${bmUrl}`,
        'history:https://example.com/unique',
      ],
    );
  });

  it('filters across tabs, bookmarks, and history with case-insensitive space-separated AND tokens', () => {
    const res = mergeUnifiedUrlCandidates({
      query: 'DOCS google',
      tabs: [
        makeTab(1, 'Google Docs - Spec', 'https://docs.google.com/document/1'),
        makeTab(2, 'GitHub', 'https://github.com'),
      ],
      bookmarks: [
        makeBookmark('Google Cloud Docs', 'https://cloud.google.com/docs'),
        makeBookmark('MDN Docs', 'https://developer.mozilla.org/docs'),
      ],
      history: [
        makeHistory('Google Workspace', 'https://workspace.google.com/docs/intro'),
        makeHistory('Google Search', 'https://www.google.com'),
      ],
    });

    assert.deepEqual(
      res.map((c) => (c.kind === 'tab' ? c.tab.title : c.item.title)),
      ['Google Docs - Spec', 'Google Cloud Docs', 'Google Workspace'],
    );
  });

  it('respects the limit parameter', () => {
    const res = mergeUnifiedUrlCandidates({
      query: '',
      tabs: [
        makeTab(1, 'T1', 'https://example.com/1'),
        makeTab(2, 'T2', 'https://example.com/2'),
      ],
      bookmarks: [makeBookmark('B1', 'https://example.com/3')],
      history: [makeHistory('H1', 'https://example.com/4')],
      limit: 3,
    });

    assert.equal(res.length, 3);
    assert.deepEqual(
      res.map((c) => c.kind),
      ['tab', 'tab', 'bookmark'],
    );
  });
});
