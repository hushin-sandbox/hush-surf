import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatSearchUrl, matchesSite } from '../src/shared/matcher.ts';

describe('matchesSite', () => {
  it('matches plain hostnames and subdomains', () => {
    assert.equal(matchesSite('https://booklog.jp/users/foo', 'booklog.jp'), true);
    assert.equal(matchesSite('https://sub.booklog.jp/item', 'booklog.jp'), true);
    assert.equal(matchesSite('https://evilbooklog.jp/', 'booklog.jp'), false);
  });

  it('matches host + path prefixes without protocol', () => {
    assert.equal(
      matchesSite('https://www.amazon.co.jp/gp/video/detail/123', 'www.amazon.co.jp/gp/video'),
      true,
    );
    assert.equal(
      matchesSite('https://www.amazon.co.jp/dp/B001', 'www.amazon.co.jp/gp/video'),
      false,
    );
  });

  it('matches full URL prefixes, RegExp, and arrays', () => {
    assert.equal(
      matchesSite('https://docs.google.com/document/d/abc', 'https://docs.google.com/document/'),
      true,
    );
    assert.equal(
      matchesSite(
        'https://b.hatena.ne.jp/example_user/hotentry?date=20261220',
        /^https:\/\/b\.hatena\.ne\.jp\/.*\/hotentry\?date/,
      ),
      true,
    );
    assert.equal(
      matchesSite('https://x.com/home', ['mail.google.com', 'x.com']),
      true,
    );
  });
});

describe('formatSearchUrl', () => {
  it('replaces {0} placeholder or appends encoded query', () => {
    assert.equal(
      formatSearchUrl('https://b.hatena.ne.jp/q/{0}?target=tag', 'TypeScript 入門'),
      'https://b.hatena.ne.jp/q/TypeScript%20%E5%85%A5%E9%96%80?target=tag',
    );
    assert.equal(
      formatSearchUrl('https://x.com/search?q=', 'hush surf'),
      'https://x.com/search?q=hush%20surf',
    );
  });
});
