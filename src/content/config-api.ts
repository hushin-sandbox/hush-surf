import { parseKeySequence, serializeKeySequence } from '../shared/keys.ts';
import type {
  CommandId,
  HushSurfSettings,
  OmnibarOptions,
  SearchAlias,
  SiteMatcher,
  TabInfo,
} from '../shared/types.ts';
import {
  copyHtmlToClipboard,
  copyTextToClipboard,
} from './actions/clipboard.ts';
import { sendSyntheticKey, type SyntheticKey } from './actions/navigation.ts';
import {
  deleteBindingsByPrefix,
  type KeyHandler,
  type KeyRegistry,
  type SiteRule,
} from './key-engine.ts';
import { callRpc } from './rpc-client.ts';

export interface SiteScopeApi {
  bind(keys: string, commandId: CommandId): void;
  mapKey(
    keys: string,
    description: string,
    handler: KeyHandler,
    opts?: { category?: string },
  ): void;
  unmap(keys: string | readonly string[]): void;
  disableAll(): void;
  disableAllExcept(keys: readonly string[]): void;
  onInit(callback: () => void): void;
}

export interface HushSurfApi {
  settings: HushSurfSettings;
  bind(keys: string, commandId: CommandId): void;
  mapKey(
    keys: string,
    description: string,
    handler: KeyHandler,
    opts?: { category?: string },
  ): void;
  unmap(keys: string | readonly string[]): void;
  disableAllExcept(keys: readonly string[]): void;
  onSite(
    matcher: SiteMatcher | readonly SiteMatcher[],
    configure: (site: SiteScopeApi) => void,
  ): void;
  addSearchAlias(alias: string, name: string, urlTemplate: string): void;
  removeSearchAlias(alias: string): void;
  openTab(
    url: string,
    opts?: { active?: boolean; currentTab?: boolean },
  ): Promise<void>;
  getTabs(opts?: { currentWindow?: boolean }): Promise<TabInfo[]>;
  copyText(text: string, notice?: string): Promise<void>;
  copyHtml(html: string, plainText: string, notice?: string): Promise<void>;
  notify(message: string, durationMs?: number): void;
  sendKey(key: SyntheticKey): void;
  openOmnibar(opts: OmnibarOptions): void;
}

export function createConfigApi(params: {
  settings: HushSurfSettings;
  registry: KeyRegistry;
  searchAliases: Map<string, SearchAlias>;
  notify: (message: string, durationMs?: number) => void;
  openOmnibar: (opts: OmnibarOptions) => void;
}): HushSurfApi {
  const { settings, registry, searchAliases, notify, openOmnibar } = params;

  return {
    settings,

    bind(keys, commandId) {
      registry.bindGlobal(keys, commandId);
    },

    mapKey(keys, description, handler, opts) {
      registry.mapGlobalKey(keys, description, handler, opts?.category ?? 'Custom');
    },

    unmap(keys) {
      registry.unmapGlobal(keys);
    },

    disableAllExcept(keys) {
      registry.disableGlobalAllExcept(keys);
    },

    onSite(matcher, configure) {
      const rule: SiteRule = {
        matcher,
        bindings: new Map(),
        unmaps: new Set(),
        disableAllExcept: null,
        onInitCallbacks: [],
      };

      const siteApi: SiteScopeApi = {
        bind(keys, commandId) {
          const cmd = registry.getCommand(commandId);
          if (!cmd) {
            throw new Error(`Unknown command ID: ${commandId}`);
          }
          const tokens = parseKeySequence(keys);
          const seq = serializeKeySequence(tokens);
          rule.bindings.set(seq, {
            sequence: seq,
            tokens,
            commandId,
            description: cmd.description,
            category: cmd.category,
            handler: cmd.handler,
            siteSpecific: true,
          });
        },

        mapKey(keys, description, handler, opts) {
          const tokens = parseKeySequence(keys);
          const seq = serializeKeySequence(tokens);
          rule.bindings.set(seq, {
            sequence: seq,
            tokens,
            description,
            category: opts?.category ?? 'Site',
            handler,
            siteSpecific: true,
          });
        },

        unmap(keys) {
          const list = Array.isArray(keys) ? keys : [keys];
          for (const k of list) {
            const tokens = parseKeySequence(k);
            if (tokens.length === 0) continue;
            const seq = serializeKeySequence(tokens);
            deleteBindingsByPrefix(rule.bindings, tokens);
            rule.unmaps.add(seq);
          }
        },

        disableAll() {
          rule.disableAllExcept = new Set();
        },

        disableAllExcept(keys) {
          rule.disableAllExcept = new Set(
            keys.map((k) => serializeKeySequence(parseKeySequence(k))),
          );
        },

        onInit(callback) {
          rule.onInitCallbacks.push(callback);
        },
      };

      configure(siteApi);
      registry.addSiteRule(rule);
    },

    addSearchAlias(alias, name, urlTemplate) {
      searchAliases.set(alias, { alias, name, urlTemplate });
    },

    removeSearchAlias(alias) {
      searchAliases.delete(alias);
    },

    async openTab(url, opts) {
      await callRpc({
        type: 'tab.open',
        url,
        active: opts?.active ?? true,
        currentTab: opts?.currentTab ?? false,
      });
    },

    async getTabs(opts) {
      const res = await callRpc({
        type: 'tab.list',
        currentWindow: opts?.currentWindow ?? true,
      });
      return res.tabs;
    },

    async copyText(text, notice) {
      await copyTextToClipboard(text);
      notify(notice ?? `Copied: ${text.length > 80 ? `${text.slice(0, 80)}...` : text}`);
    },

    async copyHtml(html, plainText, notice) {
      await copyHtmlToClipboard(html, plainText);
      notify(notice ?? `Copied HTML: ${plainText}`);
    },

    notify(message, durationMs) {
      notify(message, durationMs);
    },

    sendKey(key) {
      sendSyntheticKey(key);
    },

    openOmnibar(opts) {
      openOmnibar(opts);
    },
  };
}
