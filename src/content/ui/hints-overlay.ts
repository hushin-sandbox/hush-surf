import type { HushSurfSettings } from '../../shared/types.ts';
import type { HintTarget, HintUiRenderer } from '../actions/hints.ts';
import type { ShadowUiHost } from './shadow-host.ts';

export class HintsOverlayUi implements HintUiRenderer {
  private readonly host: ShadowUiHost;

  constructor(host: ShadowUiHost) {
    this.host = host;
  }

  render(
    targets: readonly HintTarget[],
    typed: string,
    align: HushSurfSettings['hintAlign'],
  ): void {
    const layer = this.host.getLayers().hints;
    const frag = document.createDocumentFragment();

    for (const target of targets) {
      if (typed && !target.label.startsWith(typed)) {
        continue;
      }
      const badge = document.createElement('div');
      badge.className = target.opened ? 'hs-hint opened' : 'hs-hint';

      const top = Math.max(0, Math.min(window.innerHeight - 20, target.rect.top));
      let left = target.rect.left;
      if (align === 'center') {
        left = target.rect.left + target.rect.width / 2;
      } else if (align === 'right') {
        left = target.rect.right - 24;
      }
      left = Math.max(0, Math.min(window.innerWidth - 32, left));

      badge.style.top = `${Math.round(top)}px`;
      badge.style.left = `${Math.round(left)}px`;

      if (typed.length > 0) {
        const matchedSpan = document.createElement('span');
        matchedSpan.className = 'hs-hint-matched';
        matchedSpan.textContent = target.label.slice(0, typed.length);

        const restSpan = document.createElement('span');
        restSpan.textContent = target.label.slice(typed.length);

        badge.append(matchedSpan, restSpan);
      } else {
        badge.textContent = target.label;
      }

      frag.appendChild(badge);
    }

    layer.innerHTML = '';
    layer.appendChild(frag);
  }

  clear(): void {
    this.host.getLayers().hints.innerHTML = '';
  }
}
