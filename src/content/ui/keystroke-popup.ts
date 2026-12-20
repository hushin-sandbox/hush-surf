import type { PendingCandidate } from '../key-engine.ts';
import type { ShadowUiHost } from './shadow-host.ts';

export class KeystrokePopupUi {
  private readonly host: ShadowUiHost;

  constructor(host: ShadowUiHost) {
    this.host = host;
  }

  update(prefix: string, candidates: readonly PendingCandidate[]): void {
    if (!prefix || candidates.length === 0) {
      if (this.host.hasHost()) {
        this.host.getLayers().keystroke.innerHTML = '';
      }
      return;
    }
    const layer = this.host.getLayers().keystroke;

    const panel = document.createElement('div');
    panel.className = 'hs-keystroke';

    const header = document.createElement('div');
    header.className = 'hs-keystroke-header';

    const prefixEl = document.createElement('span');
    prefixEl.className = 'hs-keystroke-prefix';
    prefixEl.textContent = `${prefix} …`;

    const hintEl = document.createElement('span');
    hintEl.className = 'hs-keystroke-hint';
    hintEl.textContent = 'Esc でキャンセル';

    header.append(prefixEl, hintEl);

    const grid = document.createElement('div');
    grid.className = 'hs-keystroke-grid';

    for (const item of candidates) {
      const row = document.createElement('div');
      row.className = 'hs-keystroke-row';

      const keyEl = document.createElement('span');
      keyEl.className = 'hs-keystroke-key';
      keyEl.textContent = item.remaining;

      const descEl = document.createElement('span');
      descEl.className = 'hs-keystroke-desc';
      descEl.textContent = item.description;

      if (item.siteSpecific) {
        const badge = document.createElement('span');
        badge.className = 'hs-help-site-badge';
        badge.textContent = 'Site';
        descEl.appendChild(badge);
      }

      row.append(keyEl, descEl);
      grid.appendChild(row);
    }

    panel.append(header, grid);
    layer.innerHTML = '';
    layer.appendChild(panel);
  }
}
