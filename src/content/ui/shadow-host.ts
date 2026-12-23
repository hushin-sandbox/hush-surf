const HOST_ID = 'hush-surf-shadow-host';

const SHADOW_STYLES = `
:host {
  all: initial;
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Noto Sans JP", sans-serif;
  font-size: 14px;
  line-height: 1.45;
  color: #e5e7eb;
}

* {
  box-sizing: border-box;
}

/* Banner */
.hs-banner {
  position: fixed;
  top: 14px;
  right: 16px;
  max-width: 480px;
  padding: 8px 14px;
  border-radius: 8px;
  background: rgba(17, 24, 39, 0.94);
  color: #f9fafb;
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35);
  font-size: 13px;
  word-break: break-all;
  opacity: 0;
  transform: translateY(-6px);
  transition: opacity 0.12s ease, transform 0.12s ease;
  pointer-events: none;
}
.hs-banner.visible {
  opacity: 1;
  transform: translateY(0);
}

/* Hints */
.hs-hint {
  position: fixed;
  padding: 1px 5px;
  border-radius: 4px;
  background: linear-gradient(180deg, #fde047 0%, #facc15 100%);
  color: #111827;
  border: 1px solid #a16207;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.25;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  white-space: nowrap;
  pointer-events: none;
}
.hs-hint.opened {
  opacity: 0.45;
}
.hs-hint-matched {
  color: #9ca3af;
}

/* Modal Backdrop */
.hs-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.42);
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 10vh;
  pointer-events: auto;
}

/* Omnibar */
.hs-omnibar {
  width: min(760px, 92vw);
  max-height: 76vh;
  display: flex;
  flex-direction: column;
  background: #111827;
  border: 1px solid #374151;
  border-radius: 10px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}
.hs-omnibar-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid #1f2937;
  background: #0f172a;
}
.hs-omnibar-badge {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 5px;
  background: #1d4ed8;
  color: #eff6ff;
  font-size: 12px;
  font-weight: 600;
}
.hs-omnibar-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #f9fafb;
  font-size: 15px;
  font-family: inherit;
}
.hs-omnibar-list {
  list-style: none;
  margin: 0;
  padding: 6px;
  overflow-y: auto;
  max-height: 60vh;
}
.hs-omnibar-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 10px;
  border-radius: 6px;
  cursor: pointer;
}
.hs-omnibar-item.active {
  background: #1e3a8a;
}
.hs-omnibar-item-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.hs-omnibar-item-tag {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 4px;
  background: #374151;
  color: #d1d5db;
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.hs-omnibar-item-title {
  color: #f9fafb;
  font-size: 13.5px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hs-omnibar-item-url {
  color: #9ca3af;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hs-omnibar-empty {
  padding: 16px;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
}
.hs-omnibar-footer {
  display: flex;
  justify-content: space-between;
  padding: 6px 14px;
  border-top: 1px solid #1f2937;
  background: #0f172a;
  color: #9ca3af;
  font-size: 11.5px;
}

/* Help Modal */
.hs-help {
  width: min(880px, 94vw);
  max-height: 82vh;
  display: flex;
  flex-direction: column;
  background: #111827;
  border: 1px solid #374151;
  border-radius: 10px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}
.hs-help-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid #1f2937;
  background: #0f172a;
}
.hs-help-title {
  font-size: 15px;
  font-weight: 700;
  color: #f9fafb;
}
.hs-help-filter {
  width: 240px;
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid #374151;
  background: #111827;
  color: #f9fafb;
  font-size: 13px;
  outline: none;
}
.hs-help-body {
  padding: 14px 16px;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}
.hs-help-section h3 {
  margin: 0 0 8px 0;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #93c5fd;
  border-bottom: 1px solid #1f2937;
  padding-bottom: 4px;
}
.hs-help-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 3px 0;
  font-size: 12.5px;
}
.hs-help-key {
  flex-shrink: 0;
  min-width: 54px;
  padding: 1px 6px;
  border-radius: 4px;
  background: #1f2937;
  border: 1px solid #374151;
  color: #fde047;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  text-align: center;
}
.hs-help-desc {
  color: #e5e7eb;
  word-break: break-word;
}
.hs-help-site-badge {
  margin-left: 4px;
  padding: 0 4px;
  border-radius: 3px;
  background: #065f46;
  color: #a7f3d0;
  font-size: 10px;
}

/* Find Bar */
.hs-find {
  position: fixed;
  bottom: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #111827;
  border: 1px solid #374151;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  pointer-events: auto;
}
.hs-find-prefix {
  color: #fde047;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 700;
}
.hs-find-input {
  width: 240px;
  background: transparent;
  border: none;
  outline: none;
  color: #f9fafb;
  font-size: 14px;
}
.hs-find-count {
  color: #9ca3af;
  font-size: 12px;
  min-width: 52px;
  text-align: right;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

/* Pending Keystroke Candidate Popup (which-key) */
.hs-keystroke {
  position: fixed;
  right: 16px;
  bottom: 16px;
  min-width: 240px;
  max-width: min(560px, 90vw);
  max-height: 55vh;
  overflow-y: auto;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(17, 24, 39, 0.95);
  border: 1px solid #374151;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.5);
  pointer-events: none;
}
.hs-keystroke-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 6px;
  margin-bottom: 6px;
  border-bottom: 1px solid #1f2937;
  font-size: 12px;
}
.hs-keystroke-prefix {
  padding: 1px 7px;
  border-radius: 4px;
  background: #1e3a8a;
  color: #eff6ff;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 700;
}
.hs-keystroke-hint {
  color: #9ca3af;
  font-size: 11px;
}
.hs-keystroke-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 4px 12px;
}
.hs-keystroke-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12.5px;
}
.hs-keystroke-key {
  flex-shrink: 0;
  min-width: 34px;
  padding: 1px 5px;
  border-radius: 4px;
  background: #1f2937;
  border: 1px solid #374151;
  color: #fde047;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  text-align: center;
}
.hs-keystroke-desc {
  color: #e5e7eb;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
`;

export interface ShadowUiLayers {
  hints: HTMLDivElement;
  modal: HTMLDivElement;
  find: HTMLDivElement;
  keystroke: HTMLDivElement;
  banner: HTMLDivElement;
}

export class ShadowUiHost {
  private layers: ShadowUiLayers | null = null;
  private readonly isolatedShadows = new WeakSet<ShadowRoot>();

  hasHost(): boolean {
    return Boolean(this.layers && document.getElementById(HOST_ID));
  }

  getLayers(): ShadowUiLayers {
    if (this.layers && document.getElementById(HOST_ID)) {
      return this.layers;
    }

    let host = document.getElementById(HOST_ID);
    if (!host) {
      host = document.createElement('div');
      host.id = HOST_ID;
      (document.documentElement ?? document.body).appendChild(host);
    }

    const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    if (!this.isolatedShadows.has(shadow)) {
      this.isolatedShadows.add(shadow);
      const stopKeyLeak = (event: Event) => {
        event.stopPropagation();
      };
      shadow.addEventListener('keydown', stopKeyLeak);
      shadow.addEventListener('keypress', stopKeyLeak);
      shadow.addEventListener('keyup', stopKeyLeak);
    }
    shadow.innerHTML = '';

    const style = document.createElement('style');
    style.textContent = SHADOW_STYLES;
    shadow.appendChild(style);

    const hints = document.createElement('div');
    const modal = document.createElement('div');
    const find = document.createElement('div');
    const keystroke = document.createElement('div');
    const banner = document.createElement('div');

    shadow.append(hints, modal, find, keystroke, banner);
    this.layers = { hints, modal, find, keystroke, banner };
    return this.layers;
  }
}
