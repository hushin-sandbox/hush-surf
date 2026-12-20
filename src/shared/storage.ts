import type { StoredUserConfig } from './types.ts';

const STORAGE_KEY_CONFIG = 'hushSurfUserConfig';
const STORAGE_KEY_DISABLED_HOSTS = 'hushSurfDisabledHosts';

export const DEFAULT_STORED_CONFIG: StoredUserConfig = {
  sourceType: 'none',
  code: '',
  sha256: '',
  updatedAt: '',
};

export async function loadStoredConfig(): Promise<StoredUserConfig> {
  const result = await chrome.storage.local.get(STORAGE_KEY_CONFIG);
  const raw = result[STORAGE_KEY_CONFIG] as Partial<StoredUserConfig> | undefined;
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_STORED_CONFIG };
  }
  return {
    sourceType: raw.sourceType ?? 'none',
    sourceUrl: raw.sourceUrl,
    code: typeof raw.code === 'string' ? raw.code : '',
    sha256: typeof raw.sha256 === 'string' ? raw.sha256 : '',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
    lastError: typeof raw.lastError === 'string' ? raw.lastError : undefined,
  };
}

export async function saveStoredConfig(config: StoredUserConfig): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY_CONFIG]: config });
}

export async function setStoredConfigError(errorMessage: string | undefined): Promise<void> {
  const current = await loadStoredConfig();
  if (current.lastError === errorMessage) return;
  await saveStoredConfig({ ...current, lastError: errorMessage });
}

export async function computeSha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function loadDisabledHosts(): Promise<string[]> {
  const result = await chrome.storage.local.get(STORAGE_KEY_DISABLED_HOSTS);
  const raw = result[STORAGE_KEY_DISABLED_HOSTS];
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === 'string' && v.length > 0);
}

export async function saveDisabledHosts(hosts: readonly string[]): Promise<void> {
  const unique = Array.from(new Set(hosts.map((h) => h.toLowerCase()))).sort();
  await chrome.storage.local.set({ [STORAGE_KEY_DISABLED_HOSTS]: unique });
}

export async function toggleDisabledHost(host: string): Promise<boolean> {
  const normalized = host.toLowerCase();
  const current = new Set(await loadDisabledHosts());
  let disabled: boolean;
  if (current.has(normalized)) {
    current.delete(normalized);
    disabled = false;
  } else {
    current.add(normalized);
    disabled = true;
  }
  await saveDisabledHosts(Array.from(current));
  return disabled;
}

export async function enableDisabledHost(host: string): Promise<string[]> {
  const normalized = host.toLowerCase();
  const next = (await loadDisabledHosts()).filter((h) => h !== normalized);
  await saveDisabledHosts(next);
  return next;
}
