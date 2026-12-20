import type { ShadowUiHost } from './shadow-host.ts';

export class BannerUi {
  private timer: number | null = null;
  private el: HTMLDivElement | null = null;

  private readonly host: ShadowUiHost;

  constructor(host: ShadowUiHost) {
    this.host = host;
  }

  show(message: string, durationMs = 2400): void {
    const layers = this.host.getLayers();
    if (!this.el || !layers.banner.contains(this.el)) {
      this.el = document.createElement('div');
      this.el.className = 'hs-banner';
      layers.banner.innerHTML = '';
      layers.banner.appendChild(this.el);
    }

    this.el.textContent = message;
    this.el.classList.add('visible');

    if (this.timer !== null) {
      window.clearTimeout(this.timer);
    }
    this.timer = window.setTimeout(() => {
      this.el?.classList.remove('visible');
      this.timer = null;
    }, durationMs);
  }
}
