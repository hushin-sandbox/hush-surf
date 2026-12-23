import { formatSearchUrl } from '../../shared/matcher.ts';
import type {
  BookmarkItemInfo,
  HistoryItemInfo,
  SearchAlias,
  TabInfo,
} from '../../shared/types.ts';
import { looksLikeUrl } from '../actions/clipboard.ts';

export function filterByTokens<T>(
  items: readonly T[],
  query: string,
  getText: (item: T) => string,
): T[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return [...items];

  return items.filter((item) => {
    const haystack = getText(item).toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });
}

export type ParsedOpenInput =
  | {
      kind: 'alias';
      alias: SearchAlias;
      query: string;
      url: string;
    }
  | {
      kind: 'url';
      url: string;
    }
  | {
      kind: 'query';
      query: string;
      searchUrl: string;
    };

export function parseOpenInput(
  rawInput: string,
  aliases: ReadonlyMap<string, SearchAlias>,
  defaultSearchUrl: string,
): ParsedOpenInput | null {
  const trimmedStart = rawInput.trimStart();
  const trimmed = trimmedStart.trimEnd();
  if (!trimmed) return null;

  const spaceIdx = trimmedStart.search(/\s/);
  if (spaceIdx > 0) {
    const prefix = trimmedStart.slice(0, spaceIdx);
    const alias = aliases.get(prefix);
    if (alias) {
      const rest = trimmedStart.slice(spaceIdx + 1).trim();
      return {
        kind: 'alias',
        alias,
        query: rest,
        url: formatSearchUrl(alias.urlTemplate, rest),
      };
    }
  }

  if (looksLikeUrl(trimmed)) {
    const url = /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    return { kind: 'url', url };
  }

  return {
    kind: 'query',
    query: trimmed,
    searchUrl: formatSearchUrl(defaultSearchUrl, trimmed),
  };
}

export type UnifiedUrlCandidate =
  | { kind: 'tab'; tab: TabInfo }
  | { kind: 'bookmark'; item: BookmarkItemInfo }
  | { kind: 'history'; item: HistoryItemInfo };

export function mergeUnifiedUrlCandidates(params: {
  query: string;
  tabs: readonly TabInfo[];
  bookmarks: readonly BookmarkItemInfo[];
  history: readonly HistoryItemInfo[];
  limit?: number;
}): UnifiedUrlCandidate[] {
  const { query, tabs, bookmarks, history, limit = 60 } = params;
  const filteredTabs = filterByTokens(tabs, query, (t) => `${t.title} ${t.url}`);
  const filteredBookmarks = filterByTokens(bookmarks, query, (b) => `${b.title} ${b.url}`);
  const filteredHistory = filterByTokens(history, query, (h) => `${h.title} ${h.url}`);

  const seenUrls = new Set<string>();
  const results: UnifiedUrlCandidate[] = [];

  for (const tab of filteredTabs) {
    results.push({ kind: 'tab', tab });
    if (tab.url) {
      seenUrls.add(tab.url);
    }
  }

  for (const item of filteredBookmarks) {
    if (seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);
    results.push({ kind: 'bookmark', item });
  }

  for (const item of filteredHistory) {
    if (seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);
    results.push({ kind: 'history', item });
  }

  return results.slice(0, limit);
}
