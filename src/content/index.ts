import type { SearchAlias } from '../shared/types.ts';
import { HintController } from './actions/hints.ts';
import { createConfigApi, type HushSurfApi } from './config-api.ts';
import {
  createDefaultSettings,
  registerBuiltinCommandsAndDefaults,
} from './defaults.ts';
import { KeyEngine, KeyRegistry } from './key-engine.ts';
import { callRpc } from './rpc-client.ts';
import { BannerUi } from './ui/banner.ts';
import { FindBarUi } from './ui/find-bar.ts';
import { HelpModalUi } from './ui/help-modal.ts';
import { HintsOverlayUi } from './ui/hints-overlay.ts';
import { KeystrokePopupUi } from './ui/keystroke-popup.ts';
import { OmnibarUi } from './ui/omnibar.ts';
import { ShadowUiHost } from './ui/shadow-host.ts';

interface HushSurfBootstrap {
  getApi: () => HushSurfApi;
  markConfigExecuted: () => void;
  reportConfigError: (err: unknown) => void;
  finalize: (opts?: { expectUserConfig?: boolean }) => void;
}

declare global {
  var __hushSurfInitialized: boolean | undefined;
  var __hushSurfBootstrap: HushSurfBootstrap | undefined;
}

function initHushSurf(): void {
  if (globalThis.__hushSurfInitialized) {
    return;
  }
  globalThis.__hushSurfInitialized = true;

  const settings = createDefaultSettings();
  const registry = new KeyRegistry();
  const searchAliases = new Map<string, SearchAlias>();
  const uiHost = new ShadowUiHost();
  const banner = new BannerUi(uiHost);
  const keystrokePopup = new KeystrokePopupUi(uiHost);

  const notify = (message: string, durationMs?: number) => {
    banner.show(message, durationMs);
  };

  const reportRuntimeError = (err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[hush-surf]', err);
    notify(`hush-surf error: ${message}`, 4000);
  };

  const engine = new KeyEngine(
    registry,
    () => settings.keySequenceTimeoutMs,
    reportRuntimeError,
    (prefix, candidates) => keystrokePopup.update(prefix, candidates),
  );

  const setModalHandler = (handler: ((event: KeyboardEvent) => boolean) | null) => {
    engine.setModalHandler(handler);
  };

  const hintsOverlay = new HintsOverlayUi(uiHost);
  const hints = new HintController(
    () => settings,
    hintsOverlay,
    notify,
    setModalHandler,
  );

  const omnibar = new OmnibarUi(
    uiHost,
    () => settings,
    () => searchAliases,
    notify,
    setModalHandler,
  );

  const helpModal = new HelpModalUi(uiHost, setModalHandler);
  const findBar = new FindBarUi(uiHost, notify, setModalHandler);
  engine.setEscapeHandler(() => findBar.clearHighlightsIfActive());

  const toggleEnabled = async () => {
    const host = window.location.hostname;
    if (!host) return;
    const res = await callRpc({ type: 'site.toggleDisabled', host });
    engine.setSiteDisabled(res.disabled);
    if (res.disabled) {
      hints.stop();
      omnibar.close();
      helpModal.close();
      findBar.closeBar(true);
      notify(`hush-surf: OFF (${host}) — Alt-s で再開`);
    } else {
      notify(`hush-surf: ON (${host})`);
    }
  };

  registerBuiltinCommandsAndDefaults(registry, {
    settings,
    hints,
    notify,
    openOmnibar: (opts) => omnibar.open(opts),
    openHelp: () => helpModal.open(registry.resolveBindings(window.location.href)),
    toggleEnabled,
    openFind: () => findBar.open(),
    findNext: () => findBar.next(),
    findPrev: () => findBar.prev(),
  });

  const api = createConfigApi({
    settings,
    registry,
    searchAliases,
    notify,
    openOmnibar: (opts) => omnibar.open(opts),
  });

  const reportConfigError = (err: unknown) => {
    const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    console.error('[hush-surf config error]', err);
    void callRpc({ type: 'config.reportError', message }).catch(() => undefined);
    // Show banner once DOM is ready
    if (document.readyState === 'loading') {
      window.addEventListener(
        'DOMContentLoaded',
        () => notify(`設定エラー: ${message}`, 5000),
        { once: true },
      );
    } else {
      notify(`設定エラー: ${message}`, 5000);
    }
  };

  let configExecuted = false;
  let bootstrapParseError: unknown = null;
  const onBootstrapError = (event: ErrorEvent) => {
    if (bootstrapParseError !== null) return;
    bootstrapParseError = event.error ?? (event.message ? new Error(event.message) : null);
  };
  window.addEventListener('error', onBootstrapError);

  let finalized = false;
  const finalize = (opts?: { expectUserConfig?: boolean }) => {
    if (finalized) return;
    finalized = true;
    window.removeEventListener('error', onBootstrapError);
    delete globalThis.__hushSurfBootstrap;
    if (opts?.expectUserConfig && !configExecuted) {
      reportConfigError(
        bootstrapParseError ??
          new SyntaxError(
            'ユーザー設定 JS に構文エラーがあるため読み込めませんでした（DevTools コンソールで詳細を確認してください）',
          ),
      );
    }
    engine.start();
    const host = window.location.hostname;
    if (host) {
      void callRpc({ type: 'site.getDisabled', host })
        .then((res) => {
          engine.setSiteDisabled(res.disabled);
        })
        .catch(() => undefined);
    }
  };

  globalThis.__hushSurfBootstrap = {
    getApi: () => api,
    markConfigExecuted: () => {
      configExecuted = true;
    },
    reportConfigError,
    finalize,
  };

  // When running in ISOLATED fallback world (before "Allow User Scripts" is enabled),
  // chrome.storage is defined and no user config script follows, so finalize immediately.
  const isIsolatedFallback =
    typeof chrome !== 'undefined' && typeof chrome.storage !== 'undefined';
  if (isIsolatedFallback) {
    finalize();
  }
}

initHushSurf();
