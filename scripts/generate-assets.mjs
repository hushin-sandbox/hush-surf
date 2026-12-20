import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const iconsDir = resolve(rootDir, 'assets/icons');
const storeDir = resolve(rootDir, 'assets/store');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function iconSvg(padding = 16) {
  // 128x128 viewBox; for store icon padding=16 gives exact 96x96 artwork per CWS guideline.
  // For toolbar icons (16/32/48), padding=6 gives crisp visual weight in Chrome's toolbar.
  const size = 128 - padding * 2;
  const scale = size / 96;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#172554"/>
      <stop offset="55%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#090d1a"/>
    </linearGradient>
    <linearGradient id="rimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#60a5fa" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#1d4ed8" stop-opacity="0.45"/>
    </linearGradient>
    <linearGradient id="waveGrad" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#2563eb"/>
      <stop offset="55%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#bae6fd"/>
    </linearGradient>
    <linearGradient id="hintGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="100%" stop-color="#facc15"/>
    </linearGradient>
    <filter id="dropShadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000000" flood-opacity="0.38"/>
    </filter>
  </defs>
  <g transform="translate(${padding}, ${padding}) scale(${scale})" filter="url(#dropShadow)">
    <!-- Keycap outer shell -->
    <rect x="2" y="2" width="92" height="92" rx="22" fill="url(#bgGrad)" stroke="url(#rimGrad)" stroke-width="3"/>
    <!-- Subtle inner keycap face -->
    <rect x="9" y="8" width="78" height="74" rx="15" fill="#111827" fill-opacity="0.65" stroke="#334155" stroke-opacity="0.55" stroke-width="1.5"/>

    <!-- Surfing wave / keyboard flow curve -->
    <path d="M 18 65 C 28 65, 32 45, 47 45 C 57 45, 59 56, 68 56 C 75 56, 79 49, 81 42"
          fill="none" stroke="url(#waveGrad)" stroke-width="8.5" stroke-linecap="round"/>
    <!-- Lower subtle ripple -->
    <path d="M 22 76 C 37 76, 44 68, 58 68 C 67 68, 72 71, 77 67"
          fill="none" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round"/>

    <!-- Vim-style golden hint keycap badge (top-right) -->
    <rect x="52" y="14" width="30" height="24" rx="6" fill="url(#hintGrad)" stroke="#a16207" stroke-width="2"/>
    <text x="67" y="31" text-anchor="middle" font-family="Consolas, 'Cascadia Mono', monospace" font-size="16" font-weight="800" fill="#111827">F</text>

    <!-- Terminal prompt / navigation chevron (top-left) -->
    <path d="M 22 22 L 33 29 L 22 36" fill="none" stroke="#e2e8f0" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}

function buildIconHtml(padding) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body {
    margin: 0;
    padding: 0;
    width: 128px;
    height: 128px;
    background: transparent;
    overflow: hidden;
  }
  svg { display: block; width: 128px; height: 128px; }
</style>
</head>
<body>${iconSvg(padding)}</body>
</html>`;
}

function buildPromoSmallHtml() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 440px;
    height: 280px;
    overflow: hidden;
    font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, "Noto Sans JP", sans-serif;
    background:
      radial-gradient(circle at 86% 18%, rgba(37, 99, 235, 0.34), transparent 46%),
      radial-gradient(circle at 14% 88%, rgba(250, 204, 21, 0.14), transparent 42%),
      linear-gradient(145deg, #0b1120 0%, #111827 60%, #090e1a 100%);
    color: #f8fafc;
  }
  .grid {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(148, 163, 184, 0.06) 1px, transparent 1px),
      linear-gradient(90deg, rgba(148, 163, 184, 0.06) 1px, transparent 1px);
    background-size: 28px 28px;
  }
  .wrap {
    position: relative;
    height: 100%;
    padding: 26px 28px 22px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .icon-box {
    width: 74px;
    height: 74px;
    flex-shrink: 0;
  }
  .icon-box svg {
    width: 74px;
    height: 74px;
    display: block;
  }
  .title {
    margin: 0;
    font-size: 30px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #f8fafc;
    line-height: 1.1;
  }
  .tagline {
    margin: 6px 0 0;
    font-size: 13px;
    color: #cbd5e1;
    line-height: 1.4;
  }
  .pills {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 6px;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 7px 10px;
    border-radius: 8px;
    background: rgba(15, 23, 42, 0.9);
    border: 1px solid #334155;
    font-size: 11.5px;
    color: #e2e8f0;
    font-weight: 600;
  }
  .kbd {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 4px;
    background: linear-gradient(180deg, #fde047 0%, #facc15 100%);
    border: 1px solid #a16207;
    color: #111827;
    font-family: Consolas, monospace;
    font-size: 11px;
    font-weight: 800;
  }
  .kbd-blue {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 4px;
    background: #1d4ed8;
    color: #eff6ff;
    font-family: Consolas, monospace;
    font-size: 11px;
    font-weight: 700;
  }
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 10px;
    border-top: 1px solid rgba(148, 163, 184, 0.16);
    font-size: 11px;
    color: #94a3b8;
  }
  .badge-mv3 {
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(6, 78, 59, 0.7);
    border: 1px solid #047857;
    color: #a7f3d0;
    font-weight: 700;
    font-size: 10.5px;
  }
</style>
</head>
<body>
  <div class="grid"></div>
  <div class="wrap">
    <div class="brand">
      <div class="icon-box">${iconSvg(6)}</div>
      <div>
        <h1 class="title">hush-surf</h1>
        <p class="tagline">Minimal, auditable Vim-like<br/>keyboard navigation for Chrome</p>
      </div>
    </div>

    <div class="pills">
      <span class="pill"><span class="kbd">F</span> Link Hints</span>
      <span class="pill"><span class="kbd-blue">T</span> Omnibar</span>
      <span class="pill"><span class="kbd">J</span><span class="kbd">K</span> Smooth Scroll</span>
      <span class="pill"><span class="kbd-blue">JS</span> userScripts API</span>
    </div>

    <div class="footer">
      <span>Shadow DOM UI · IME Friendly</span>
      <span class="badge-mv3">0 Runtime Deps · MV3</span>
    </div>
  </div>
</body>
</html>`;
}

function buildScreenshot1HintsHtml() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 1280px;
    height: 800px;
    overflow: hidden;
    font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, "Noto Sans JP", sans-serif;
    background: linear-gradient(135deg, #0b1120 0%, #111827 55%, #0f172a 100%);
    color: #f8fafc;
  }
  .canvas {
    width: 1280px;
    height: 800px;
    padding: 28px 36px 32px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .hero-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .hero-left {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .hero-icon svg { width: 42px; height: 42px; display: block; }
  .hero-title {
    margin: 0;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.01em;
  }
  .hero-sub {
    margin: 2px 0 0;
    font-size: 13.5px;
    color: #94a3b8;
  }
  .hero-chips {
    display: flex;
    gap: 10px;
  }
  .chip {
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(30, 41, 59, 0.9);
    border: 1px solid #334155;
    font-size: 12.5px;
    color: #e2e8f0;
    font-weight: 600;
  }
  .chip b { color: #fde047; font-family: Consolas, monospace; }

  /* Browser frame */
  .browser {
    position: relative;
    flex: 1;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid #334155;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    display: flex;
    flex-direction: column;
    background: #ffffff;
  }
  .chrome-top {
    height: 44px;
    background: #1e293b;
    display: flex;
    align-items: center;
    padding: 0 14px;
    gap: 10px;
    border-bottom: 1px solid #334155;
  }
  .dots { display: flex; gap: 6px; margin-right: 6px; }
  .dot { width: 11px; height: 11px; border-radius: 50%; }
  .dot.r { background: #ef4444; }
  .dot.y { background: #f59e0b; }
  .dot.g { background: #22c55e; }
  .tab {
    padding: 6px 14px;
    border-radius: 8px 8px 0 0;
    font-size: 12px;
    color: #94a3b8;
    background: #0f172a;
  }
  .tab.active {
    background: #334155;
    color: #f8fafc;
    font-weight: 600;
  }
  .addr {
    height: 36px;
    background: #0f172a;
    border-bottom: 1px solid #1e293b;
    display: flex;
    align-items: center;
    padding: 0 16px;
    gap: 12px;
    font-size: 12.5px;
    color: #94a3b8;
  }
  .url-bar {
    flex: 1;
    background: #1e293b;
    color: #e2e8f0;
    padding: 4px 12px;
    border-radius: 999px;
    font-family: Consolas, monospace;
    font-size: 12px;
  }

  /* Simulated web page (light docs page) */
  .page {
    position: relative;
    flex: 1;
    background: #f8fafc;
    color: #0f172a;
    display: grid;
    grid-template-columns: 240px 1fr;
    overflow: hidden;
  }
  .sidebar {
    background: #f1f5f9;
    border-right: 1px solid #e2e8f0;
    padding: 20px 18px;
  }
  .side-title {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #64748b;
    margin-bottom: 12px;
  }
  .side-link {
    position: relative;
    display: block;
    padding: 8px 10px 8px 26px;
    margin-bottom: 4px;
    border-radius: 6px;
    font-size: 13.5px;
    color: #334155;
    font-weight: 500;
  }
  .side-link.current {
    background: #dbeafe;
    color: #1d4ed8;
    font-weight: 700;
  }
  .main {
    padding: 26px 36px;
  }
  .nav-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 16px;
    margin-bottom: 20px;
    border-bottom: 1px solid #e2e8f0;
  }
  .breadcrumbs {
    display: flex;
    gap: 10px;
    font-size: 13px;
    color: #64748b;
  }
  .breadcrumbs a {
    position: relative;
    color: #2563eb;
    text-decoration: none;
    font-weight: 600;
  }
  .nav-actions {
    display: flex;
    gap: 10px;
  }
  .fake-btn {
    position: relative;
    padding: 6px 14px;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    font-size: 12.5px;
    font-weight: 600;
    color: #1e293b;
  }
  .fake-btn.primary {
    background: #2563eb;
    border-color: #1d4ed8;
    color: #ffffff;
  }
  .article h2 {
    margin: 0 0 10px;
    font-size: 26px;
    color: #0f172a;
  }
  .article p {
    margin: 0 0 16px;
    font-size: 14.5px;
    line-height: 1.65;
    color: #334155;
    max-width: 780px;
  }
  .article a.inline {
    position: relative;
    display: inline-block;
    padding-left: 28px;
    color: #1d4ed8;
    text-decoration: underline;
    font-weight: 600;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    margin-top: 20px;
  }
  .card {
    position: relative;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 16px;
  }
  .card h3 {
    margin: 0 0 6px;
    font-size: 15px;
    color: #0f172a;
  }
  .card p {
    margin: 0;
    font-size: 12.5px;
    color: #475569;
    line-height: 1.5;
  }

  /* Authentic hush-surf Hint Badges */
  .hs-hint {
    position: absolute;
    padding: 1px 6px;
    border-radius: 4px;
    background: linear-gradient(180deg, #fde047 0%, #facc15 100%);
    color: #111827;
    border: 1px solid #a16207;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.32);
    font-family: Consolas, Menlo, monospace;
    font-size: 12px;
    font-weight: 800;
    line-height: 1.25;
    letter-spacing: 0.03em;
    z-index: 20;
  }
  .hs-hint .matched { color: #9ca3af; }

  /* Authentic hush-surf Keystroke Popup (which-key) */
  .hs-keystroke {
    position: absolute;
    right: 18px;
    bottom: 18px;
    width: 440px;
    padding: 12px 14px;
    border-radius: 10px;
    background: rgba(17, 24, 39, 0.96);
    border: 1px solid #374151;
    box-shadow: 0 16px 38px rgba(0, 0, 0, 0.45);
    color: #e5e7eb;
    z-index: 30;
  }
  .hs-keystroke-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 7px;
    margin-bottom: 8px;
    border-bottom: 1px solid #1f2937;
    font-size: 12px;
  }
  .hs-keystroke-prefix {
    padding: 2px 8px;
    border-radius: 4px;
    background: #1e3a8a;
    color: #eff6ff;
    font-family: Consolas, monospace;
    font-weight: 700;
  }
  .hs-keystroke-hint {
    color: #9ca3af;
    font-size: 11px;
  }
  .hs-keystroke-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px 14px;
  }
  .hs-keystroke-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
  }
  .hs-keystroke-key {
    min-width: 34px;
    padding: 1px 6px;
    border-radius: 4px;
    background: #1f2937;
    border: 1px solid #374151;
    color: #fde047;
    font-family: Consolas, monospace;
    font-size: 12px;
    text-align: center;
    font-weight: 700;
  }
  .hs-keystroke-desc { color: #e5e7eb; }

  /* Authentic Banner */
  .hs-banner {
    position: absolute;
    bottom: 18px;
    left: 266px;
    padding: 8px 14px;
    border-radius: 8px;
    background: rgba(17, 24, 39, 0.94);
    color: #f9fafb;
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35);
    font-size: 12.5px;
    z-index: 30;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="hero-bar">
      <div class="hero-left">
        <div class="hero-icon">${iconSvg(6)}</div>
        <div>
          <h1 class="hero-title">Link Hints &amp; Key Sequence Popup</h1>
          <p class="hero-sub">Click links without touching the mouse — isolated in Shadow DOM with zero page CSS conflict</p>
        </div>
      </div>
      <div class="hero-chips">
        <span class="chip"><b>f</b> Open</span>
        <span class="chip"><b>r</b> Background Tab</span>
        <span class="chip"><b>cf</b> Multi-Open</span>
        <span class="chip"><b>&lt;Alt-s&gt;</b> Toggle Site</span>
      </div>
    </div>

    <div class="browser">
      <div class="chrome-top">
        <div class="dots"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span></div>
        <div class="tab active">Chrome Extensions · MV3 Documentation</div>
        <div class="tab">hushin-sandbox/hush-surf</div>
        <div class="tab">MDN Web Docs</div>
      </div>
      <div class="addr">
        <span>←</span><span>→</span><span>↻</span>
        <div class="url-bar">https://developer.chrome.com/docs/extensions/develop/concepts/user-scripts</div>
      </div>

      <div class="page">
        <div class="sidebar">
          <div class="side-title">Documentation</div>
          <div class="side-link"><span class="hs-hint" style="left:2px;top:6px;">A</span>Overview</div>
          <div class="side-link"><span class="hs-hint" style="left:2px;top:6px;">S</span>Architecture</div>
          <div class="side-link current"><span class="hs-hint" style="left:2px;top:6px;">D</span>User Scripts API</div>
          <div class="side-link"><span class="hs-hint" style="left:2px;top:6px;">F</span>Content Scripts</div>
          <div class="side-link"><span class="hs-hint" style="left:2px;top:6px;">G</span>Service Workers</div>
          <div class="side-link"><span class="hs-hint" style="left:2px;top:6px;">Y</span>Permissions</div>
          <div class="side-link"><span class="hs-hint" style="left:2px;top:6px;">U</span>Keyboard Shortcuts</div>
          <div class="side-link"><span class="hs-hint" style="left:2px;top:6px;">I</span>Security &amp; Audit</div>
        </div>

        <div class="main">
          <div class="nav-row">
            <div class="breadcrumbs">
              <a href="#">Docs<span class="hs-hint" style="left:0px;top:-19px;">O</span></a> /
              <a href="#">Extensions<span class="hs-hint" style="left:0px;top:-19px;">W</span></a> /
              <span>User Scripts</span>
            </div>
            <div class="nav-actions">
              <div class="fake-btn"><span class="hs-hint" style="left:-8px;top:-14px;">E</span>Search Docs</div>
              <div class="fake-btn primary"><span class="hs-hint" style="left:-8px;top:-14px;">R</span>API Reference</div>
            </div>
          </div>

          <div class="article">
            <h2>Keyboard-First Browsing with Zero Runtime Dependencies</h2>
            <p>
              Navigate any webpage using crisp prefix-free link hints, smooth Vim scrolling
              (<code>j</code>/<code>k</code>, <code>d</code>/<code>u</code>, <code>gg</code>/<code>G</code>),
              and fast tab workflows. Check the
              <a class="inline" href="#">default keybindings<span class="hs-hint" style="left:0px;top:2px;">AS</span></a>
              or customize site-specific rules with the
              <a class="inline" href="#">clean JavaScript API<span class="hs-hint" style="left:0px;top:2px;">AD</span></a>.
            </p>

            <div class="cards">
              <div class="card">
                <span class="hs-hint" style="left:10px;top:-9px;">AF</span>
                <h3>Prefix-Free Link Hints</h3>
                <p>Press <b>f</b> to click, <b>F</b> for active tab, <b>r</b> for background tab, or <b>cf</b> to batch-open links.</p>
              </div>
              <div class="card">
                <span class="hs-hint" style="left:10px;top:-9px;">AG</span>
                <h3>Shadow DOM Isolation</h3>
                <p>All overlays, hints, and modals render inside a dedicated Shadow DOM — never broken by site CSS.</p>
              </div>
              <div class="card">
                <span class="hs-hint" style="left:10px;top:-9px;">AY</span>
                <h3>IME &amp; SPA Ready</h3>
                <p>Full Japanese IME composition guard plus dynamic per-site rules that follow SPA navigation.</p>
              </div>
            </div>
          </div>

          <div class="hs-banner">Copied URL: developer.chrome.com/docs/extensions/...</div>

          <div class="hs-keystroke">
            <div class="hs-keystroke-header">
              <span class="hs-keystroke-prefix">g</span>
              <span class="hs-keystroke-hint">Esc / Ctrl-[ でキャンセル</span>
            </div>
            <div class="hs-keystroke-grid">
              <div class="hs-keystroke-row"><span class="hs-keystroke-key">g</span><span class="hs-keystroke-desc">ページ先頭へ移動</span></div>
              <div class="hs-keystroke-row"><span class="hs-keystroke-key">0</span><span class="hs-keystroke-desc">先頭のタブへ移動</span></div>
              <div class="hs-keystroke-row"><span class="hs-keystroke-key">$</span><span class="hs-keystroke-desc">末尾のタブへ移動</span></div>
              <div class="hs-keystroke-row"><span class="hs-keystroke-key">u</span><span class="hs-keystroke-desc">親階層の URL へ移動</span></div>
              <div class="hs-keystroke-row"><span class="hs-keystroke-key">i</span><span class="hs-keystroke-desc">最初の入力欄へフォーカス</span></div>
              <div class="hs-keystroke-row"><span class="hs-keystroke-key">e</span><span class="hs-keystroke-desc">chrome://extensions を開く</span></div>
              <div class="hs-keystroke-row"><span class="hs-keystroke-key">s</span><span class="hs-keystroke-desc">hush-surf 設定画面を開く</span></div>
              <div class="hs-keystroke-row"><span class="hs-keystroke-key">x0</span><span class="hs-keystroke-desc">左側のタブをすべて閉じる</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildScreenshot2OmnibarHtml() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 1280px;
    height: 800px;
    overflow: hidden;
    font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, "Noto Sans JP", sans-serif;
    background: linear-gradient(135deg, #0b1120 0%, #111827 55%, #0f172a 100%);
    color: #f8fafc;
  }
  .canvas {
    width: 1280px;
    height: 800px;
    padding: 28px 36px 32px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .hero-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .hero-left { display: flex; align-items: center; gap: 14px; }
  .hero-icon svg { width: 42px; height: 42px; display: block; }
  .hero-title { margin: 0; font-size: 24px; font-weight: 800; }
  .hero-sub { margin: 2px 0 0; font-size: 13.5px; color: #94a3b8; }
  .hero-chips { display: flex; gap: 10px; }
  .chip {
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(30, 41, 59, 0.9);
    border: 1px solid #334155;
    font-size: 12.5px;
    color: #e2e8f0;
    font-weight: 600;
  }
  .chip b { color: #fde047; font-family: Consolas, monospace; }

  .stage {
    position: relative;
    flex: 1;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid #334155;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    background: #1e293b;
  }
  /* Blurred background webpage hint */
  .bg-page {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, #e2e8f0 0%, #cbd5e1 100%);
    filter: brightness(0.42);
    padding: 60px 80px;
    color: #334155;
  }
  .bg-card {
    background: #f8fafc;
    border-radius: 12px;
    height: 100%;
    padding: 36px;
    opacity: 0.7;
  }
  .bg-line { height: 18px; background: #cbd5e1; border-radius: 6px; margin-bottom: 14px; }

  /* Two floating authentic hush-surf panels side-by-side */
  .overlay-grid {
    position: relative;
    z-index: 5;
    height: 100%;
    padding: 42px 44px;
    display: grid;
    grid-template-columns: 1.25fr 0.95fr;
    gap: 28px;
    align-items: start;
  }

  /* Authentic Omnibar */
  .hs-omnibar {
    display: flex;
    flex-direction: column;
    background: #111827;
    border: 1px solid #374151;
    border-radius: 12px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
    overflow: hidden;
  }
  .hs-omnibar-header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 16px;
    border-bottom: 1px solid #1f2937;
    background: #0f172a;
  }
  .hs-omnibar-badge {
    padding: 3px 9px;
    border-radius: 5px;
    background: #1d4ed8;
    color: #eff6ff;
    font-size: 12px;
    font-weight: 700;
  }
  .hs-omnibar-input {
    color: #f9fafb;
    font-size: 15px;
  }
  .cursor {
    display: inline-block;
    width: 2px;
    height: 16px;
    background: #60a5fa;
    vertical-align: middle;
    margin-left: 2px;
  }
  .hs-omnibar-list {
    list-style: none;
    margin: 0;
    padding: 8px;
  }
  .hs-omnibar-item {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 9px 11px;
    border-radius: 7px;
  }
  .hs-omnibar-item.active { background: #1e3a8a; }
  .hs-omnibar-item-row { display: flex; align-items: center; gap: 8px; }
  .hs-omnibar-item-tag {
    padding: 1px 6px;
    border-radius: 4px;
    background: #374151;
    color: #d1d5db;
    font-size: 11px;
    font-family: Consolas, monospace;
  }
  .hs-omnibar-item.active .hs-omnibar-item-tag {
    background: #2563eb;
    color: #eff6ff;
  }
  .hs-omnibar-item-title {
    color: #f9fafb;
    font-size: 13.5px;
    font-weight: 600;
  }
  .hs-omnibar-item-url {
    color: #9ca3af;
    font-size: 12px;
    font-family: Consolas, monospace;
  }
  .hs-omnibar-item.active .hs-omnibar-item-url { color: #bfdbfe; }
  .hs-omnibar-footer {
    display: flex;
    justify-content: space-between;
    padding: 8px 16px;
    border-top: 1px solid #1f2937;
    background: #0f172a;
    color: #9ca3af;
    font-size: 11.5px;
  }

  /* Authentic Help Modal */
  .hs-help {
    display: flex;
    flex-direction: column;
    background: #111827;
    border: 1px solid #374151;
    border-radius: 12px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
    overflow: hidden;
  }
  .hs-help-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid #1f2937;
    background: #0f172a;
  }
  .hs-help-title { font-size: 14.5px; font-weight: 700; color: #f9fafb; }
  .hs-help-filter {
    padding: 4px 10px;
    border-radius: 6px;
    border: 1px solid #374151;
    background: #111827;
    color: #9ca3af;
    font-size: 12px;
  }
  .hs-help-body {
    padding: 14px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .hs-help-section h3 {
    margin: 0 0 8px;
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #93c5fd;
    border-bottom: 1px solid #1f2937;
    padding-bottom: 4px;
  }
  .hs-help-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 3px 0;
    font-size: 12.5px;
  }
  .hs-help-key {
    min-width: 58px;
    padding: 2px 6px;
    border-radius: 4px;
    background: #1f2937;
    border: 1px solid #374151;
    color: #fde047;
    font-family: Consolas, monospace;
    font-size: 12px;
    text-align: center;
    font-weight: 700;
  }
  .hs-help-desc { color: #e5e7eb; }
  .hs-help-site-badge {
    margin-left: 6px;
    padding: 1px 5px;
    border-radius: 3px;
    background: #065f46;
    color: #a7f3d0;
    font-size: 10px;
    font-weight: 700;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="hero-bar">
      <div class="hero-left">
        <div class="hero-icon">${iconSvg(6)}</div>
        <div>
          <h1 class="hero-title">Lightweight Omnibar &amp; Built-in Keybind Help</h1>
          <p class="hero-sub">Switch tabs, search bookmarks &amp; history, launch search aliases, and inspect active shortcuts anytime</p>
        </div>
      </div>
      <div class="hero-chips">
        <span class="chip"><b>T</b> Tabs</span>
        <span class="chip"><b>b</b> Bookmarks</span>
        <span class="chip"><b>o</b> Open / History</span>
        <span class="chip"><b>?</b> Help</span>
      </div>
    </div>

    <div class="stage">
      <div class="bg-page">
        <div class="bg-card">
          <div class="bg-line" style="width:45%;height:26px;"></div>
          <div class="bg-line" style="width:82%;"></div>
          <div class="bg-line" style="width:74%;"></div>
          <div class="bg-line" style="width:60%;"></div>
        </div>
      </div>

      <div class="overlay-grid">
        <div class="hs-omnibar">
          <div class="hs-omnibar-header">
            <span class="hs-omnibar-badge">Open</span>
            <span class="hs-omnibar-input">chrome userscripts<span class="cursor"></span></span>
          </div>
          <ul class="hs-omnibar-list">
            <li class="hs-omnibar-item active">
              <div class="hs-omnibar-item-row">
                <span class="hs-omnibar-item-tag">HIST</span>
                <span class="hs-omnibar-item-title">chrome.userScripts | Chrome for Developers</span>
              </div>
              <div class="hs-omnibar-item-url">https://developer.chrome.com/docs/extensions/reference/api/userScripts</div>
            </li>
            <li class="hs-omnibar-item">
              <div class="hs-omnibar-item-row">
                <span class="hs-omnibar-item-tag">HIST</span>
                <span class="hs-omnibar-item-title">hushin-sandbox/hush-surf: Minimal Vim-like Chrome extension</span>
              </div>
              <div class="hs-omnibar-item-url">https://github.com/hushin-sandbox/hush-surf</div>
            </li>
            <li class="hs-omnibar-item">
              <div class="hs-omnibar-item-row">
                <span class="hs-omnibar-item-tag">HIST</span>
                <span class="hs-omnibar-item-title">Shadow DOM - Web APIs | MDN</span>
              </div>
              <div class="hs-omnibar-item-url">https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM</div>
            </li>
            <li class="hs-omnibar-item">
              <div class="hs-omnibar-item-row">
                <span class="hs-omnibar-item-tag">alias:mdn</span>
                <span class="hs-omnibar-item-title">MDN Web Docs (mdn &lt;query&gt;)</span>
              </div>
              <div class="hs-omnibar-item-url">https://developer.mozilla.org/search?q={0}</div>
            </li>
            <li class="hs-omnibar-item">
              <div class="hs-omnibar-item-row">
                <span class="hs-omnibar-item-tag">alias:gh</span>
                <span class="hs-omnibar-item-title">GitHub Search (gh &lt;query&gt;)</span>
              </div>
              <div class="hs-omnibar-item-url">https://github.com/search?q={0}</div>
            </li>
            <li class="hs-omnibar-item">
              <div class="hs-omnibar-item-row">
                <span class="hs-omnibar-item-tag">SEARCH</span>
                <span class="hs-omnibar-item-title">検索: chrome userscripts</span>
              </div>
              <div class="hs-omnibar-item-url">https://www.google.com/search?q=chrome%20userscripts</div>
            </li>
          </ul>
          <div class="hs-omnibar-footer">
            <span>↑↓ / Tab / Ctrl-n,p: 選択</span>
            <span>Enter: 開く / Shift+Enter: 新規タブ / Esc: 閉じる</span>
          </div>
        </div>

        <div class="hs-help">
          <div class="hs-help-header">
            <span class="hs-help-title">hush-surf Keybindings (?)</span>
            <span class="hs-help-filter">Filter shortcuts...</span>
          </div>
          <div class="hs-help-body">
            <div class="hs-help-section">
              <h3>Tabs &amp; History</h3>
              <div class="hs-help-row"><span class="hs-help-key">h / l</span><span class="hs-help-desc">前 / 次のタブへ移動</span></div>
              <div class="hs-help-row"><span class="hs-help-key">H / L</span><span class="hs-help-desc">履歴を戻る / 進む</span></div>
              <div class="hs-help-row"><span class="hs-help-key">x / X</span><span class="hs-help-desc">タブを閉じる / 復元</span></div>
              <div class="hs-help-row"><span class="hs-help-key">&lt;Alt-p&gt;</span><span class="hs-help-desc">ピン留めをトグル</span></div>
            </div>
            <div class="hs-help-section">
              <h3>Omnibar &amp; Find</h3>
              <div class="hs-help-row"><span class="hs-help-key">T</span><span class="hs-help-desc">開いているタブを検索</span></div>
              <div class="hs-help-row"><span class="hs-help-key">b</span><span class="hs-help-desc">ブックマークを検索</span></div>
              <div class="hs-help-row"><span class="hs-help-key">o</span><span class="hs-help-desc">履歴・URL・検索エイリアス</span></div>
              <div class="hs-help-row"><span class="hs-help-key">/</span><span class="hs-help-desc">ページ内検索 (n / N で移動)</span></div>
            </div>
            <div class="hs-help-section">
              <h3>Custom Rules (userScripts)</h3>
              <div class="hs-help-row"><span class="hs-help-key">cm</span><span class="hs-help-desc">Markdown リンクをコピー</span></div>
              <div class="hs-help-row"><span class="hs-help-key">]</span><span class="hs-help-desc">Next item<span class="hs-help-site-badge">SITE</span></span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildScreenshot3OptionsHtml() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 1280px;
    height: 800px;
    overflow: hidden;
    font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, "Noto Sans JP", sans-serif;
    background: linear-gradient(135deg, #0b1120 0%, #111827 55%, #0f172a 100%);
    color: #e5e7eb;
  }
  .canvas {
    width: 1280px;
    height: 800px;
    padding: 28px 36px 32px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .hero-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .hero-left { display: flex; align-items: center; gap: 14px; }
  .hero-icon svg { width: 42px; height: 42px; display: block; }
  .hero-title { margin: 0; font-size: 24px; font-weight: 800; color: #f8fafc; }
  .hero-sub { margin: 2px 0 0; font-size: 13.5px; color: #94a3b8; }
  .hero-chips { display: flex; gap: 10px; }
  .chip {
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(6, 78, 59, 0.55);
    border: 1px solid #047857;
    font-size: 12.5px;
    color: #a7f3d0;
    font-weight: 600;
  }

  .options-frame {
    flex: 1;
    border-radius: 14px;
    border: 1px solid #334155;
    background: #0b1120;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    padding: 24px 28px;
    display: grid;
    grid-template-columns: 420px 1fr;
    gap: 20px;
    overflow: hidden;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .card {
    background: #111827;
    border: 1px solid #1f2937;
    border-radius: 10px;
    padding: 16px 18px;
  }
  .card h2 {
    margin: 0 0 10px;
    font-size: 15px;
    color: #f8fafc;
  }
  .badge-ok {
    display: inline-block;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    background: #064e3b;
    color: #a7f3d0;
    margin-bottom: 12px;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: 92px 1fr;
    gap: 6px 10px;
    margin: 0;
    font-size: 12.5px;
  }
  .meta-grid dt { color: #9ca3af; }
  .meta-grid dd { margin: 0; color: #e5e7eb; word-break: break-all; }
  .mono { font-family: Consolas, Menlo, monospace; font-size: 11.5px; }

  .input-row {
    display: flex;
    gap: 8px;
    margin-top: 8px;
  }
  .fake-input {
    flex: 1;
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid #374151;
    background: #0f172a;
    color: #cbd5e1;
    font-family: Consolas, monospace;
    font-size: 11.5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .btn {
    padding: 8px 13px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 700;
    color: #ffffff;
    background: #2563eb;
    white-space: nowrap;
  }
  .btn-sec {
    background: #1f2937;
    border: 1px solid #374151;
    color: #e5e7eb;
  }
  .host-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 10px;
    border-radius: 6px;
    background: #0f172a;
    border: 1px solid #1f2937;
    font-family: Consolas, monospace;
    font-size: 12.5px;
    margin-top: 6px;
  }

  .editor-card {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .editor-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }
  .editor-header h2 { margin: 0; }
  .btn-group { display: flex; gap: 8px; }
  pre.code {
    flex: 1;
    margin: 0;
    padding: 13px 15px;
    border-radius: 8px;
    border: 1px solid #374151;
    background: #0f172a;
    font-family: Consolas, Menlo, monospace;
    font-size: 12.2px;
    line-height: 1.46;
    color: #e2e8f0;
    overflow: hidden;
  }
  .c { color: #64748b; }
  .k { color: #93c5fd; }
  .f { color: #fde047; }
  .s { color: #86efac; }
  .n { color: #f9a8d4; }
</style>
</head>
<body>
  <div class="canvas">
    <div class="hero-bar">
      <div class="hero-left">
        <div class="hero-icon">${iconSvg(6)}</div>
        <div>
          <h1 class="hero-title">Clean JavaScript Config &amp; Auditable Caching</h1>
          <p class="hero-sub">Customize bindings, search aliases, and per-site rules safely via chrome.userScripts — with SHA-256 verification</p>
        </div>
      </div>
      <div class="hero-chips">
        <span class="chip">No eval() · Local Cache · SHA-256</span>
      </div>
    </div>

    <div class="options-frame">
      <div class="col">
        <div class="card">
          <h2>ランタイム状態 &amp; キャッシュ情報</h2>
          <div class="badge-ok">USER_SCRIPT モード（カスタム設定 有効）</div>
          <dl class="meta-grid">
            <dt>読み込み元</dt><dd>HTTPS 手動キャッシュ</dd>
            <dt>取得 URL</dt><dd class="mono">https://raw.githubusercontent.com/.../hush-surf.config.js</dd>
            <dt>最終更新</dt><dd>2026/12/20 14:30:12</dd>
            <dt>サイズ</dt><dd>4,218 bytes (132 行)</dd>
            <dt>SHA-256</dt><dd class="mono">8f4e2a19c7b0d5f3e1a84c2b9f0e6d12...</dd>
          </dl>
        </div>

        <div class="card">
          <h2>HTTPS URL から手動取得</h2>
          <div style="font-size:12px;color:#9ca3af;">起動ごとの自動通信なし。ボタン押下時のみ取得してローカルにキャッシュします。</div>
          <div class="input-row">
            <div class="fake-input">https://raw.githubusercontent.com/.../config.js</div>
            <div class="btn">取得して適用</div>
          </div>
        </div>

        <div class="card" style="flex:1;">
          <h2>無効化中のサイト (&lt;Alt-s&gt;)</h2>
          <div class="host-item"><span>docs.google.com</span><span class="btn btn-sec" style="padding:3px 9px;font-size:11px;">再有効化</span></div>
          <div class="host-item"><span>www.figma.com</span><span class="btn btn-sec" style="padding:3px 9px;font-size:11px;">再有効化</span></div>
        </div>
      </div>

      <div class="card editor-card">
        <div class="editor-header">
          <h2>カスタム設定 JS（ローカル編集 / プレビュー）</h2>
          <div class="btn-group">
            <div class="btn">保存して適用</div>
            <div class="btn btn-sec">デフォルトに戻す</div>
          </div>
        </div>
        <pre class="code"><span class="c">// @ts-check — Full editor autocomplete via hush-surf-config.d.ts</span>
<span class="k">const</span> {
  settings, mapKey, onSite, addSearchAlias,
  copyText, getTabs, openOmnibar,
} = api;

settings.scrollStepSize = <span class="n">140</span>;
settings.hintChars = <span class="s">'asdfgyuiowertnm'</span>;

<span class="c">// Custom search alias + direct Omnibar launcher</span>
<span class="f">addSearchAlias</span>(<span class="s">'mdn'</span>, <span class="s">'MDN'</span>, <span class="s">'https://developer.mozilla.org/search?q={0}'</span>);
<span class="f">mapKey</span>(<span class="s">'om'</span>, <span class="s">'Search MDN'</span>, () =&gt; <span class="f">openOmnibar</span>({ mode: <span class="s">'search'</span>, alias: <span class="s">'mdn'</span> }));

<span class="c">// Copy current page as Markdown link</span>
<span class="f">mapKey</span>(<span class="s">'cm'</span>, <span class="s">'Copy Markdown link'</span>, () =&gt; {
  <span class="k">return</span> <span class="f">copyText</span>(<span class="s">\`[\${document.title}](\${location.href})\`</span>);
}, { category: <span class="s">'Copy'</span> });

<span class="c">// Copy all tabs in current window</span>
<span class="f">mapKey</span>(<span class="s">'cM'</span>, <span class="s">'Copy all tabs'</span>, <span class="k">async</span> () =&gt; {
  <span class="k">const</span> tabs = <span class="k">await</span> <span class="f">getTabs</span>({ currentWindow: <span class="k">true</span> });
  <span class="k">await</span> <span class="f">copyText</span>(tabs.<span class="f">map</span>((t) =&gt; <span class="s">\`- [\${t.title}](\${t.url})\`</span>).<span class="f">join</span>(<span class="s">'\\n'</span>));
}, { category: <span class="s">'Copy'</span> });

<span class="c">// Dynamic per-site rules (SPA friendly)</span>
<span class="f">onSite</span>([<span class="s">'mail.google.com'</span>, <span class="s">'x.com'</span>], (site) =&gt; {
  site.<span class="f">unmap</span>([<span class="s">'j'</span>, <span class="s">'k'</span>, <span class="s">'f'</span>, <span class="s">'x'</span>]);
});</pre>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function renderWithChrome(htmlPath, outPngPath, width, height, transparent = false) {
  const fileUrl = `file:///${htmlPath.replace(/\\/g, '/')}`;
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--force-device-scale-factor=2',
    `--window-size=${width},${height}`,
    `--screenshot=${outPngPath}`,
  ];
  if (transparent) {
    args.push('--default-background-color=00000000');
  }
  args.push(fileUrl);
  execFileSync(CHROME_PATH, args, { stdio: 'pipe' });
}

function resizeWithPillow(srcPath, dstPath, width, height, keepAlpha) {
  const py = `
from PIL import Image
im = Image.open(${JSON.stringify(srcPath)})
if ${keepAlpha ? 'True' : 'False'}:
    im = im.convert("RGBA")
else:
    im = im.convert("RGB")
im = im.resize((${width}, ${height}), Image.Resampling.LANCZOS)
im.save(${JSON.stringify(dstPath)}, "PNG", optimize=True)
print(f"{${JSON.stringify(dstPath)}}: {im.size} {im.mode}")
`;
  const out = execFileSync('python', ['-c', py], { encoding: 'utf8' });
  process.stdout.write(out);
}

mkdirSync(iconsDir, { recursive: true });
mkdirSync(storeDir, { recursive: true });

const workDir = mkdtempSync(join(tmpdir(), 'hush-surf-assets-'));
try {
  // 1. Icons (toolbar padding=6 for 16/32/48, store guideline padding=16 for 128)
  const toolbarHtml = join(workDir, 'icon-toolbar.html');
  const toolbarRaw = join(workDir, 'icon-toolbar-raw.png');
  writeFileSync(toolbarHtml, buildIconHtml(6), 'utf8');
  renderWithChrome(toolbarHtml, toolbarRaw, 128, 128, true);

  for (const size of [16, 32, 48]) {
    resizeWithPillow(toolbarRaw, resolve(iconsDir, `icon-${size}.png`), size, size, true);
  }

  const storeIconHtml = join(workDir, 'icon-store.html');
  const storeIconRaw = join(workDir, 'icon-store-raw.png');
  writeFileSync(storeIconHtml, buildIconHtml(16), 'utf8');
  renderWithChrome(storeIconHtml, storeIconRaw, 128, 128, true);
  resizeWithPillow(storeIconRaw, resolve(iconsDir, 'icon-128.png'), 128, 128, true);
  resizeWithPillow(storeIconRaw, resolve(storeDir, 'store-icon-128.png'), 128, 128, true);

  // 2. Small promo tile (440x280, RGB no alpha)
  const promoHtml = join(workDir, 'promo.html');
  const promoRaw = join(workDir, 'promo-raw.png');
  writeFileSync(promoHtml, buildPromoSmallHtml(), 'utf8');
  renderWithChrome(promoHtml, promoRaw, 440, 280, false);
  resizeWithPillow(promoRaw, resolve(storeDir, 'promo-small-440x280.png'), 440, 280, false);

  // 3. Screenshots (1280x800, RGB no alpha)
  const shots = [
    { name: 'screenshot-1-hints-1280x800.png', html: buildScreenshot1HintsHtml() },
    { name: 'screenshot-2-omnibar-1280x800.png', html: buildScreenshot2OmnibarHtml() },
    { name: 'screenshot-3-options-1280x800.png', html: buildScreenshot3OptionsHtml() },
  ];
  for (const shot of shots) {
    const htmlPath = join(workDir, `${shot.name}.html`);
    const rawPath = join(workDir, `${shot.name}-raw.png`);
    writeFileSync(htmlPath, shot.html, 'utf8');
    renderWithChrome(htmlPath, rawPath, 1280, 800, false);
    resizeWithPillow(rawPath, resolve(storeDir, shot.name), 1280, 800, false);
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
