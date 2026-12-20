/// <reference path="../types/hush-surf-config.d.ts" />
// @ts-check

/**
 * hush-surf sample configuration
 *
 * Note: Built-in defaults already include:
 *   h/l = prev/next tab, H/L = back/forward, R = reload,
 *   r/C = background hint, f/F/cf = hints, S = search selection/clipboard,
 *   {/} = prev/next page link, [/] = ArrowLeft/ArrowRight
 */
const {
  settings,
  mapKey,
  onSite,
  addSearchAlias,
  openTab,
  getTabs,
  copyText,
  copyHtml,
  notify,
  sendKey,
  openOmnibar,
} = api;

// ---- Settings ----
settings.hintChars = 'asdfgyuiowertnm';
settings.scrollStepSize = 140;
settings.smoothScroll = true;
settings.hintAlign = 'left';
settings.nextLinkRegex = /((forward|>>|next|次[のへ]|→)+)/i;
settings.prevLinkRegex = /((back|<<|prev(ious)?|前[のへ]|←)+)/i;
settings.historyMUOrder = false;

// ---- Utils ----
/** @param {string | number} txt */
const padZero = (txt) => `0${txt}`.slice(-2);
/** @param {Date} date */
const formatDate = (date, format = 'YYYY/MM/DD hh:mm:ss') =>
  format
    .replace('YYYY', String(date.getFullYear()))
    .replace('MM', padZero(date.getMonth() + 1))
    .replace('DD', padZero(date.getDate()))
    .replace('hh', padZero(date.getHours()))
    .replace('mm', padZero(date.getMinutes()))
    .replace('ss', padZero(date.getSeconds()));

/** @param {string} url */
const openBackground = (url) => openTab(url, { active: false });

// ---- Search Aliases ----
addSearchAlias(
  'th',
  'hatena tag',
  'https://b.hatena.ne.jp/q/{0}?safe=on&sort=recent&date_range=5y&target=tag&users=3',
);
addSearchAlias('x', 'Twitter', 'https://x.com/search?q={0}');
mapKey(
  'otw',
  'Open Search with alias x',
  () => openOmnibar({ mode: 'search', alias: 'x' }),
  { category: 'Search' },
);
addSearchAlias('xf', 'Twitter フォロワーのみ', 'https://x.com/search?pf=on&q={0}');
addSearchAlias(
  '3',
  'Google 3ヶ月以内',
  'https://www.google.co.jp/search?q={0}&tbs=qdr:m3,lr:lang_1ja&lr=lang_ja',
);
addSearchAlias('r', 'Yahoo!リアルタイム検索', 'https://search.yahoo.co.jp/realtime/search?p={0}');
addSearchAlias('wi', 'Wikipedia', 'https://ja.wikipedia.org/w/index.php?search={0}');
addSearchAlias('mdn', 'MDN', 'https://developer.mozilla.org/ja/search?q={0}');
addSearchAlias('npm', 'npm', 'https://www.npmjs.com/search?q={0}');
addSearchAlias('am', 'Amazon', 'https://www.amazon.co.jp/s?k={0}');
addSearchAlias('k', 'Amazon Kindle', 'https://www.amazon.co.jp/s?i=digital-text&k={0}');
addSearchAlias('alc', 'alc', 'https://eow.alc.co.jp/search?q={0}');
mapKey(
  'oa',
  'Open Search with alias alc',
  () => openOmnibar({ mode: 'search', alias: 'alc' }),
  { category: 'Search' },
);
addSearchAlias('me', 'mercari', 'https://www.mercari.com/jp/search/?keyword={0}');

// ---- Copy Formats ----
/** @param {string} str */
const escapeHtml = (str) =>
  str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** @param {string} format */
const copyTitleAndUrl = (format) => {
  const text = format
    .replace('%URL%', location.href)
    .replace('%TITLE%', document.title);
  return copyText(text);
};

mapKey('cm', 'Copy title and link (Markdown)', () => copyTitleAndUrl('[%TITLE%](%URL%)'), {
  category: 'Copy',
});
mapKey(
  'cM',
  'Copy all tabs (Markdown)',
  async () => {
    const tabs = await getTabs({ currentWindow: true });
    const text = tabs.map((t) => `- [${t.title}](${t.url})`).join('\n');
    await copyText(text, `Copied ${tabs.length} tabs (Markdown)`);
  },
  { category: 'Copy' },
);
mapKey('ct', 'Copy title and link (Textile)', () => copyTitleAndUrl('"%TITLE%":%URL%'), {
  category: 'Copy',
});
mapKey('ch', 'Copy title and link (Human readable)', () => copyTitleAndUrl('%TITLE% / %URL%'), {
  category: 'Copy',
});
mapKey('cb', 'Copy title and link (Scrapbox)', () => copyTitleAndUrl('[%TITLE% %URL%]'), {
  category: 'Copy',
});
mapKey('ca', 'Copy title and link (HTML <a>)', () => copyTitleAndUrl('<a href="%URL%">%TITLE%</a>'), {
  category: 'Copy',
});
mapKey('cp', 'Copy title and link (PlantUML)', () => copyTitleAndUrl('[[%URL% %TITLE%]]'), {
  category: 'Copy',
});
mapKey(
  'cr',
  'Copy rich text link',
  () =>
    copyHtml(
      `<a href="${escapeHtml(location.href)}">${escapeHtml(document.title)}</a>`,
      document.title,
      `Rich Copied: ${document.title}`,
    ),
  { category: 'Copy' },
);
mapKey('co', 'Copy title and link (Org)', () => copyTitleAndUrl('[[%URL%][%TITLE%]]'), {
  category: 'Copy',
});
mapKey(
  'cO',
  'Copy all tabs (Org)',
  async () => {
    const tabs = await getTabs({ currentWindow: true });
    const text = tabs.map((t) => `- [[${t.url}][${t.title}]]`).join('\n');
    await copyText(text, `Copied ${tabs.length} tabs (Org)`);
  },
  { category: 'Copy' },
);

// ---- Chrome URLs ----
mapKey('gS', 'Open Chrome settings', () => openTab('chrome://settings/'), {
  category: 'Chrome',
});

// ---- AI Summarize & Translate ----
const createAiQuery = () => {
  const query = `${document.title} ${window.location.href} を日本語で要約してください。
要約には以下の要素を含めてください：
- **主要なポイント** - ページの重要な情報や主張をいくつか箇条書きで示してください。
- **具体例やケーススタディ** - 記載されている例やケーススタディがあれば、それも箇条書きに含めてください。
- **結論や推奨事項** - ページで示されている結論や推奨事項を簡潔にまとめてください。
- **重要なデータや統計** - ページ中の特筆すべきデータや統計があればその要点を示してください。
`;
  return encodeURIComponent(query);
};

mapKey('=f', 'Summarize with Felo AI', () => openBackground(`https://felo.ai/search?q=${createAiQuery()}`), {
  category: 'AI',
});
mapKey('=o', 'Summarize with ChatGPT', () => openBackground(`https://chatgpt.com/?q=${createAiQuery()}`), {
  category: 'AI',
});
mapKey('=c', 'Summarize with Claude', () => openBackground(`https://claude.ai/new?q=${createAiQuery()}`), {
  category: 'AI',
});
mapKey('=p', 'Summarize with Perplexity', () => openBackground(`https://www.perplexity.ai/?q=${createAiQuery()}`), {
  category: 'AI',
});
mapKey('=g', 'Summarize with Gemini', () => openBackground(`https://gemini.google.com/app?q=${createAiQuery()}`), {
  category: 'AI',
});

const createTranslateQuery = () => {
  const query = `${document.title} ${window.location.href} を日本語に翻訳してください。
専門用語は適切な訳語を使用し、コードブロックはそのまま保持してください。
`;
  return encodeURIComponent(query);
};
mapKey(
  '=t',
  'Translate with Gemini',
  () => openBackground(`https://gemini.google.com/app?q=${createTranslateQuery()}`),
  { category: 'AI' },
);

// ---- External Tools ----
mapKey(
  ';t',
  'Google Translate',
  () => {
    const selection = window.getSelection()?.toString() ?? '';
    if (selection === '') {
      return openTab(
        `https://translate.google.com/translate?js=n&sl=auto&tl=ja&u=${encodeURIComponent(window.location.href)}`,
      );
    }
    return openTab(
      `https://translate.google.com/?sl=auto&tl=ja&text=${encodeURIComponent(selection)}`,
    );
  },
  { category: 'Misc' },
);

mapKey(
  ';b',
  'Hatena Bookmark',
  () => {
    let url = window.location.href;
    if (url.startsWith('https://app.getpocket.com/read/')) {
      const href = document.querySelector('header a')?.getAttribute('href');
      if (href) {
        url = decodeURIComponent(href.replace('https://getpocket.com/redirect?url=', ''));
      }
    }
    if (url.startsWith('http://')) {
      return openBackground(`https://b.hatena.ne.jp/entry/${url.replace('http://', '')}`);
    }
    if (url.startsWith('https://')) {
      return openBackground(`https://b.hatena.ne.jp/entry/s/${url.replace('https://', '')}`);
    }
    notify('はてなブックマークに対応していないページです');
  },
  { category: 'Misc' },
);

mapKey(';G', '魚拓', () => openTab(`https://megalodon.jp/?url=${encodeURIComponent(location.href)}`), {
  category: 'Misc',
});

// ---- Org-protocol ----
/** @param {string} text */
const escapeForOrg = (text) =>
  text
    .replaceAll('(', '%28')
    .replaceAll(')', '%29')
    .replaceAll("'", '%27');

/**
 * @param {string} path
 * @param {Record<string, string>} query
 */
const buildOrgUrl = (path, query) => {
  const qs = Object.entries(query)
    .map(([key, value]) => `${encodeURIComponent(key)}=${escapeForOrg(encodeURIComponent(String(value)))}`)
    .join('&');
  return `${path}?${qs}`;
};

/** @param {string} template */
const orgCapture = (template) => {
  const url = buildOrgUrl('org-protocol://capture', {
    template,
    url: window.location.href,
    title: document.title.replace(/\|/g, '-'),
    body: window.getSelection()?.toString() ?? '',
  });
  window.location.href = url;
};

/**
 * @param {string} template
 * @param {Record<string, string>} [option]
 */
const orgRoamCapture = (template, option = {}) => {
  const url = buildOrgUrl('org-protocol://roam-ref', {
    template,
    ref: window.location.href,
    title: document.title,
    body: window.getSelection()?.toString() ?? '',
    releaseDate: '',
    creator: '',
    ...option,
  });
  window.location.href = url;
};

mapKey(',m', 'org-capture memo', () => orgCapture('M'), { category: 'Org' });
mapKey(',t', 'org-capture todo', () => orgCapture('T'), { category: 'Org' });
mapKey(',l', 'org-capture read it later', () => orgCapture('L'), { category: 'Org' });
mapKey(',r', 'org-roam-capture ref', () => orgRoamCapture('r'), { category: 'Org' });
mapKey(
  ',z',
  'org-roam-capture Resonance Calendar',
  () => {
    switch (window.location.hostname) {
      case 'booklog.jp': {
        const infoText = document.querySelector('.item-area-info')?.textContent ?? '';
        const match = infoText.match(/\/ (.*?発売)/);
        const titleEl = document.querySelector('.item-area-info-title');
        const linkHref = document.querySelector('.item-area-info-title a')?.getAttribute('href') ?? '';
        const author = document.querySelector('.author-link')?.textContent?.trim() ?? '';
        orgRoamCapture('z', {
          title: titleEl?.textContent?.trim() ?? document.title,
          ref: location.origin + linkHref,
          type: 'Book',
          creator: author,
          releaseDate: match?.[1] ?? '',
        });
        return;
      }
      case 'www.amazon.co.jp': {
        const asinEl = /** @type {HTMLInputElement | null} */ (
          document.querySelector("[name='ASIN'], [name='ASIN.0']")
        );
        const url = asinEl ? `https://www.amazon.co.jp/dp/${asinEl.value}` : window.location.href;
        const releaseDate =
          document
            .querySelector(
              '#rpi-attribute-book_details-publication_date > div.a-section.a-spacing-none.a-text-center.rpi-attribute-value > span',
            )
            ?.textContent?.trim() ?? '';
        orgRoamCapture('z', {
          title: document.querySelector('#productTitle')?.textContent?.trim() ?? document.title,
          ref: url,
          type: 'Book',
          creator: document.querySelector('.author a')?.textContent?.trim() ?? '',
          releaseDate,
        });
        return;
      }
      case 'www.youtube.com': {
        orgRoamCapture('z', { type: 'Video' });
        return;
      }
      default:
        orgRoamCapture('z', { type: 'Web' });
    }
  },
  { category: 'Org' },
);

// ---- URL Cleanup ----
mapKey('=q', 'Delete query', () => {
  location.href = location.href.replace(/\?.*/, '');
}, { category: 'URL' });
mapKey('=h', 'Delete hash', () => {
  location.href = location.href.replace(/#.*/, '');
}, { category: 'URL' });

// ---- Site-specific Rules ----
/** @param {string} selector */
const clickElm = (selector) => () => {
  const el = /** @type {HTMLElement | null} */ (document.querySelector(selector));
  el?.click();
};

// Google Slides
onSite('https://docs.google.com/presentation/', (site) => {
  const focusDoc = () => {
    setTimeout(() => {
      document.getElementById('docs-chrome')?.focus();
    }, 10);
  };
  site.onInit(focusDoc);
  site.mapKey(']', 'Next slide', () => {
    sendKey('ArrowRight');
    focusDoc();
  });
  site.mapKey('[', 'Prev slide', () => {
    sendKey('ArrowLeft');
    focusDoc();
  });
});

// Google Drive PDF viewer
onSite('https://drive.google.com/file/d/', (site) => {
  /** @param {number} pageNumber */
  const goToPage = (pageNumber) => {
    const input = /** @type {HTMLInputElement | null} */ (document.querySelector('input'));
    if (!input) {
      notify('ページ番号入力欄が見つかりません');
      return;
    }
    const enterEvent = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      bubbles: true,
    });
    for (let i = 0; i < 2; i += 1) {
      input.select();
      input.value = String(pageNumber);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(enterEvent);
    }
  };

  const getCurrentPage = () => {
    const input = /** @type {HTMLInputElement | null} */ (document.querySelector('input'));
    return input ? parseInt(input.value, 10) : null;
  };

  const getTotalPages = () => {
    const input = document.querySelector('input');
    const grandParentDiv = input?.parentElement?.parentElement;
    if (!grandParentDiv) return null;
    const children = Array.from(grandParentDiv.children);
    const slashIndex = children.findIndex((child) => child.textContent?.trim() === '/');
    const pageCountDiv = children[slashIndex + 1];
    return pageCountDiv ? parseInt(pageCountDiv.textContent ?? '', 10) : null;
  };

  site.mapKey(']', 'Next PDF page', () => {
    const current = getCurrentPage();
    const total = getTotalPages();
    if (current && total && current < total) {
      goToPage(current + 1);
    }
  });
  site.mapKey('[', 'Prev PDF page', () => {
    const current = getCurrentPage();
    if (current && current > 1) {
      goToPage(current - 1);
    }
  });
});

// Booklog
onSite('booklog.jp', (site) => {
  site.mapKey(']', 'Next review', clickElm('#modal-review-next'));
  site.mapKey('[', 'Prev review', clickElm('#modal-review-prev'));
  site.mapKey('d', '読み終わった', clickElm('#status3'));
  site.mapKey('R', 'Read by Kindle', () => {
    const href = document.querySelector('.item-area-info-title a')?.getAttribute('href') ?? '';
    const asin = href.replace(/.*\//, '');
    if (asin) {
      return openTab(`https://read.amazon.co.jp/?asin=${asin}`, { active: true });
    }
  });
});

// Amazon JP URL shorten
onSite('www.amazon.co.jp', (site) => {
  site.mapKey('=s', 'Amazon URLを短縮', () => {
    const asinEl = /** @type {HTMLInputElement | null} */ (
      document.querySelector("[name='ASIN'], [name='ASIN.0']")
    );
    if (asinEl?.value) {
      location.href = `https://www.amazon.co.jp/dp/${asinEl.value}`;
    }
  });
});

// Hatena hotentry date navigation
onSite(/^https:\/\/b\.hatena\.ne\.jp\/.*\/hotentry\?date/, (site) => {
  /** @param {number} diff */
  const moveDate = (diff) => () => {
    const url = new URL(window.location.href);
    const dateTxt = url.searchParams.get('date');
    const match = dateTxt?.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (!match || !match[1] || !match[2] || !match[3]) return;
    const date = new Date(
      parseInt(match[1], 10),
      parseInt(match[2], 10) - 1,
      parseInt(match[3], 10) + diff,
    );
    url.searchParams.set('date', formatDate(date, 'YYYYMMDD'));
    location.href = url.href;
  };
  site.mapKey(']', 'Next date', moveDate(1));
  site.mapKey('[', 'Prev date', moveDate(-1));
});

// Partial unmaps on keyboard-heavy web apps (keep copy / org-capture keys active)
onSite(['mail.google.com', 'x.com', 'feedly.com', 'www.figma.com/file'], (site) => {
  site.unmap([
    'j', 'k', 'o', 'd', 'u', 'T', 'f', 'F', 'C', 'x', 'S', 'H', 'L', '[', ']',
  ]);
});

// Video Speed Controller coexistence
const videoSpeedKeys = ['d', 's', 'z', 'x', 'r', 'g', 'v'];
onSite(['www.amazon.co.jp/gp/video', 'www.netflix.com/watch'], (site) => {
  site.unmap(videoSpeedKeys);
});

onSite('www.youtube.com', (site) => {
  site.unmap([...videoSpeedKeys, 'h', 'j', 'k', 'l', 'f', 't', 'C']);
});

// Full disable on Google Docs
onSite('https://docs.google.com/document/', (site) => {
  site.disableAll();
});
