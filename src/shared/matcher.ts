import type { SiteMatcher } from './types.ts';

function matchesSingle(url: string, matcher: SiteMatcher): boolean {
  if (matcher instanceof RegExp) {
    return matcher.test(url);
  }

  if (matcher.startsWith('http://') || matcher.startsWith('https://')) {
    return url.startsWith(matcher);
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (matcher.includes('/')) {
    const hostAndPath = `${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
    return hostAndPath.startsWith(matcher);
  }

  const normalizedHost = matcher.toLowerCase();
  const currentHost = parsed.hostname.toLowerCase();
  return (
    currentHost === normalizedHost || currentHost.endsWith(`.${normalizedHost}`)
  );
}

export function matchesSite(
  url: string,
  matcher: SiteMatcher | readonly SiteMatcher[],
): boolean {
  if (Array.isArray(matcher)) {
    return matcher.some((item) => matchesSingle(url, item));
  }
  return matchesSingle(url, matcher as SiteMatcher);
}

export function formatSearchUrl(template: string, query: string): string {
  const encoded = encodeURIComponent(query);
  if (template.includes('{0}')) {
    return template.replaceAll('{0}', encoded);
  }
  return `${template}${encoded}`;
}
