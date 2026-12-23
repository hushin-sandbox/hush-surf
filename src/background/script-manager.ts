import { loadStoredConfig, setStoredConfigError } from '../shared/storage.ts';
import type { ExtensionStatus } from '../shared/types.ts';

const USER_SCRIPT_ID = 'hush-surf-runtime';
const FALLBACK_SCRIPT_ID = 'hush-surf-fallback';
const TARGET_MATCHES = ['http://*/*', 'https://*/*'];

let syncQueue: Promise<ExtensionStatus> | null = null;

export async function isUserScriptsAvailable(): Promise<boolean> {
  try {
    if (typeof chrome.userScripts === 'undefined') {
      return false;
    }
    await chrome.userScripts.getScripts();
    return true;
  } catch {
    return false;
  }
}

export function wrapUserConfigCode(rawCode: string): string {
  return `(() => {
  const boot = globalThis.__hushSurfBootstrap;
  if (!boot) return;
  boot.markConfigExecuted();
  const api = boot.getApi();
  try {
${rawCode}
  } catch (err) {
    boot.reportConfigError(err);
  }
})();`;
}

export function buildFinalizeCode(expectUserConfig: boolean): string {
  return `globalThis.__hushSurfBootstrap?.finalize({ expectUserConfig: ${expectUserConfig ? 'true' : 'false'} });`;
}

async function unregisterFallbackIfPresent(): Promise<void> {
  try {
    const existing = await chrome.scripting.getRegisteredContentScripts({
      ids: [FALLBACK_SCRIPT_ID],
    });
    if (existing.length > 0) {
      await chrome.scripting.unregisterContentScripts({
        ids: [FALLBACK_SCRIPT_ID],
      });
    }
  } catch {
    // Ignore when not registered
  }
}

async function registerFallback(): Promise<void> {
  await unregisterFallbackIfPresent();
  await chrome.scripting.registerContentScripts([
    {
      id: FALLBACK_SCRIPT_ID,
      matches: TARGET_MATCHES,
      js: ['content.js'],
      allFrames: true,
      runAt: 'document_start',
      world: 'ISOLATED',
    },
  ]);
}

async function unregisterUserScriptIfPresent(): Promise<void> {
  try {
    const existing = await chrome.userScripts.getScripts({
      ids: [USER_SCRIPT_ID],
    });
    if (existing.length > 0) {
      await chrome.userScripts.unregister({ ids: [USER_SCRIPT_ID] });
    }
  } catch {
    // Ignore when not registered
  }
}

async function doSyncScripts(): Promise<ExtensionStatus> {
  const config = await loadStoredConfig();
  const available = await isUserScriptsAvailable();

  if (available) {
    await unregisterFallbackIfPresent();
    await chrome.userScripts.configureWorld({ messaging: true });
    await unregisterUserScriptIfPresent();

    const js: chrome.userScripts.ScriptSource[] = [{ file: 'content.js' }];
    const trimmedCode = config.code.trim();
    let hasUserConfig = false;
    if (trimmedCode.length > 0) {
      if (trimmedCode.startsWith('<')) {
        await setStoredConfigError(
          '設定コードが "<" で始まっています（HTMLページを取得している可能性があります）。raw JavaScript の URL を指定してください。',
        );
      } else {
        js.push({ code: wrapUserConfigCode(config.code) });
        hasUserConfig = true;
      }
    }
    js.push({ code: buildFinalizeCode(hasUserConfig) });

    await chrome.userScripts.register([
      {
        id: USER_SCRIPT_ID,
        matches: TARGET_MATCHES,
        allFrames: true,
        runAt: 'document_start',
        world: 'USER_SCRIPT',
        js,
      },
    ]);

    return {
      userScriptsAvailable: true,
      activeMode: 'user_script',
      config,
    };
  }

  await registerFallback();
  return {
    userScriptsAvailable: false,
    activeMode: 'fallback',
    config,
  };
}

export function syncScripts(): Promise<ExtensionStatus> {
  const next = (syncQueue ?? Promise.resolve()).then(
    () => doSyncScripts(),
    () => doSyncScripts(),
  );
  syncQueue = next;
  return next;
}

/**
 * Lightweight startup hook for Service Worker wakeups:
 * re-enables USER_SCRIPT messaging (which Chrome does not persist across restarts)
 * without tearing down already-registered scripts.
 */
export async function ensureRuntimeReady(): Promise<void> {
  const available = await isUserScriptsAvailable();
  if (available) {
    await chrome.userScripts.configureWorld({ messaging: true });
    const existing = await chrome.userScripts.getScripts({ ids: [USER_SCRIPT_ID] });
    if (existing.length === 0) {
      await syncScripts();
    }
    return;
  }

  const fallback = await chrome.scripting
    .getRegisteredContentScripts({ ids: [FALLBACK_SCRIPT_ID] })
    .catch(() => []);
  if (fallback.length === 0) {
    await syncScripts();
  }
}

export async function getExtensionStatus(): Promise<ExtensionStatus> {
  const config = await loadStoredConfig();
  const available = await isUserScriptsAvailable();
  return {
    userScriptsAvailable: available,
    activeMode: available ? 'user_script' : 'fallback',
    config,
  };
}
