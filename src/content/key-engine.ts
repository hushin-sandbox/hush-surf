import {
  normalizeKeyboardEvent,
  parseKeySequence,
  serializeKeySequence,
  type KeyEventLike,
} from '../shared/keys.ts';
import { matchesSite } from '../shared/matcher.ts';
import type { CommandId, SiteMatcher } from '../shared/types.ts';

export interface KeyHandlerContext {
  event?: KeyboardEvent;
  token?: string;
  repeat?: boolean;
}

export type KeyHandler = (ctx?: KeyHandlerContext) => void | Promise<void>;

export interface CommandDefinition {
  id: CommandId;
  description: string;
  category: string;
  handler: KeyHandler;
}

export interface KeyBinding {
  sequence: string;
  tokens: readonly string[];
  commandId?: CommandId;
  description: string;
  category: string;
  handler: KeyHandler;
  siteSpecific?: boolean;
}

export interface SiteRule {
  matcher: SiteMatcher | readonly SiteMatcher[];
  bindings: Map<string, KeyBinding>;
  unmaps: Set<string>;
  disableAllExcept: Set<string> | null;
  onInitCallbacks: Array<() => void>;
}

export function startsWithKeyTokens(
  tokens: readonly string[],
  prefix: readonly string[],
): boolean {
  if (prefix.length === 0 || tokens.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i += 1) {
    if (tokens[i] !== prefix[i]) return false;
  }
  return true;
}

export function deleteBindingsByPrefix(
  bindings: Map<string, KeyBinding>,
  prefix: readonly string[],
): void {
  if (prefix.length === 0) return;
  for (const [seq, binding] of bindings) {
    if (startsWithKeyTokens(binding.tokens, prefix)) {
      bindings.delete(seq);
    }
  }
}

export class KeyRegistry {
  private readonly commands = new Map<CommandId, CommandDefinition>();
  private readonly defaultBindings = new Map<string, KeyBinding>();
  private readonly globalBindings = new Map<string, KeyBinding>();
  private readonly globalUnmaps = new Set<string>();
  private globalDisableAllExcept: Set<string> | null = null;
  private readonly siteRules: SiteRule[] = [];
  private revision = 0;

  private cachedUrl: string | null = null;
  private cachedRevision = -1;
  private cachedResolved = new Map<string, KeyBinding>();

  registerCommand(def: CommandDefinition): void {
    this.commands.set(def.id, def);
  }

  getCommand(id: CommandId): CommandDefinition | undefined {
    return this.commands.get(id);
  }

  bindDefault(keys: string, commandId: CommandId): void {
    const cmd = this.commands.get(commandId);
    if (!cmd) {
      throw new Error(`Unknown command ID: ${commandId}`);
    }
    const tokens = parseKeySequence(keys);
    const seq = serializeKeySequence(tokens);
    this.defaultBindings.set(seq, {
      sequence: seq,
      tokens,
      commandId,
      description: cmd.description,
      category: cmd.category,
      handler: cmd.handler,
    });
    this.revision += 1;
  }

  bindGlobal(keys: string, commandId: CommandId): void {
    const cmd = this.commands.get(commandId);
    if (!cmd) {
      throw new Error(`Unknown command ID: ${commandId}`);
    }
    const tokens = parseKeySequence(keys);
    const seq = serializeKeySequence(tokens);
    this.globalBindings.set(seq, {
      sequence: seq,
      tokens,
      commandId,
      description: cmd.description,
      category: cmd.category,
      handler: cmd.handler,
    });
    this.revision += 1;
  }

  mapGlobalKey(
    keys: string,
    description: string,
    handler: KeyHandler,
    category = 'Custom',
  ): void {
    const tokens = parseKeySequence(keys);
    const seq = serializeKeySequence(tokens);
    this.globalBindings.set(seq, {
      sequence: seq,
      tokens,
      description,
      category,
      handler,
    });
    this.revision += 1;
  }

  unmapGlobal(keys: string | readonly string[]): void {
    const list = Array.isArray(keys) ? keys : [keys];
    for (const k of list) {
      const tokens = parseKeySequence(k);
      if (tokens.length === 0) continue;
      const seq = serializeKeySequence(tokens);
      deleteBindingsByPrefix(this.globalBindings, tokens);
      this.globalUnmaps.add(seq);
    }
    this.revision += 1;
  }

  disableGlobalAllExcept(keys: readonly string[]): void {
    this.globalDisableAllExcept = new Set(
      keys.map((k) => serializeKeySequence(parseKeySequence(k))),
    );
    this.revision += 1;
  }

  addSiteRule(rule: SiteRule): void {
    this.siteRules.push(rule);
    this.revision += 1;
  }

  getMatchingSiteRules(url: string): SiteRule[] {
    return this.siteRules.filter((rule) => matchesSite(url, rule.matcher));
  }

  getToggleBindings(): Map<string, KeyBinding> {
    const unmapPrefixes = Array.from(this.globalUnmaps, parseKeySequence);
    const result = new Map<string, KeyBinding>();
    for (const [seq, binding] of this.defaultBindings) {
      if (
        binding.commandId === 'ui.toggleEnabled' &&
        !unmapPrefixes.some((prefix) => startsWithKeyTokens(binding.tokens, prefix))
      ) {
        result.set(seq, binding);
      }
    }
    for (const [seq, binding] of this.globalBindings) {
      if (binding.commandId === 'ui.toggleEnabled') {
        result.set(seq, binding);
      }
    }
    return result;
  }

  resolveBindings(url: string): Map<string, KeyBinding> {
    if (this.cachedUrl === url && this.cachedRevision === this.revision) {
      return this.cachedResolved;
    }

    const active = new Map<string, KeyBinding>();

    for (const [seq, binding] of this.defaultBindings) {
      active.set(seq, binding);
    }

    if (this.globalDisableAllExcept !== null) {
      for (const seq of Array.from(active.keys())) {
        if (!this.globalDisableAllExcept.has(seq)) {
          active.delete(seq);
        }
      }
    }

    for (const seq of this.globalUnmaps) {
      deleteBindingsByPrefix(active, parseKeySequence(seq));
    }

    for (const [seq, binding] of this.globalBindings) {
      active.set(seq, binding);
    }

    for (const rule of this.siteRules) {
      if (!matchesSite(url, rule.matcher)) continue;

      if (rule.disableAllExcept !== null) {
        for (const seq of Array.from(active.keys())) {
          if (!rule.disableAllExcept.has(seq)) {
            active.delete(seq);
          }
        }
      }

      for (const seq of rule.unmaps) {
        deleteBindingsByPrefix(active, parseKeySequence(seq));
      }

      for (const [seq, binding] of rule.bindings) {
        active.set(seq, { ...binding, siteSpecific: true });
      }
    }

    this.cachedUrl = url;
    this.cachedRevision = this.revision;
    this.cachedResolved = active;
    return active;
  }
}

export interface PendingCandidate {
  remaining: string;
  fullSequence: string;
  description: string;
  category: string;
  siteSpecific?: boolean;
}

export function getPendingCandidates(
  buffer: readonly string[],
  bindings: ReadonlyMap<string, KeyBinding>,
): PendingCandidate[] {
  if (buffer.length === 0) return [];
  const candidates: PendingCandidate[] = [];

  for (const binding of bindings.values()) {
    const tokens = binding.tokens;
    if (tokens.length <= buffer.length) continue;

    let matchesPrefix = true;
    for (let i = 0; i < buffer.length; i += 1) {
      if (tokens[i] !== buffer[i]) {
        matchesPrefix = false;
        break;
      }
    }
    if (!matchesPrefix) continue;

    candidates.push({
      remaining: serializeKeySequence(tokens.slice(buffer.length)),
      fullSequence: binding.sequence,
      description: binding.description,
      category: binding.category,
      siteSpecific: binding.siteSpecific,
    });
  }

  candidates.sort((a, b) => a.remaining.localeCompare(b.remaining));
  return candidates;
}

export type MatchResult =
  | { status: 'exact'; binding: KeyBinding }
  | { status: 'ambiguous'; binding: KeyBinding }
  | { status: 'prefix' }
  | { status: 'none' };

export function matchKeyBuffer(
  buffer: readonly string[],
  bindings: ReadonlyMap<string, KeyBinding>,
): MatchResult {
  if (buffer.length === 0) return { status: 'none' };

  let exactBinding: KeyBinding | undefined;
  let hasLongerPrefix = false;

  for (const binding of bindings.values()) {
    const tokens = binding.tokens;
    if (tokens.length < buffer.length) continue;

    let matchesPrefix = true;
    for (let i = 0; i < buffer.length; i += 1) {
      if (tokens[i] !== buffer[i]) {
        matchesPrefix = false;
        break;
      }
    }
    if (!matchesPrefix) continue;

    if (tokens.length === buffer.length) {
      exactBinding = binding;
    } else {
      hasLongerPrefix = true;
    }
  }

  if (exactBinding && !hasLongerPrefix) {
    return { status: 'exact', binding: exactBinding };
  }
  if (exactBinding && hasLongerPrefix) {
    return { status: 'ambiguous', binding: exactBinding };
  }
  if (hasLongerPrefix) {
    return { status: 'prefix' };
  }
  return { status: 'none' };
}

function getDeepActiveElement(): Element | null {
  let active: Element | null = document.activeElement;
  while (active && active.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

export function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') {
    if (el instanceof HTMLInputElement) {
      const type = (el.type || 'text').toLowerCase();
      if (type === 'button' || type === 'submit' || type === 'reset' || type === 'checkbox' || type === 'radio') {
        return false;
      }
    }
    return true;
  }
  if (el instanceof HTMLElement && el.isContentEditable) {
    return true;
  }
  if (el.getAttribute('role') === 'textbox' || el.getAttribute('role') === 'combobox') {
    return true;
  }
  return false;
}

export class KeyEngine {
  private buffer: string[] = [];
  private timer: number | null = null;
  private modalHandler: ((event: KeyboardEvent) => boolean) | null = null;
  private escapeHandler: (() => boolean) | null = null;
  private siteDisabled = false;
  private readonly executedInitRules = new WeakSet<SiteRule>();
  private started = false;

  private readonly registry: KeyRegistry;
  private readonly getTimeoutMs: () => number;
  private readonly onError: (error: unknown) => void;
  private readonly onPendingChange?: (
    prefix: string,
    candidates: readonly PendingCandidate[],
  ) => void;

  constructor(
    registry: KeyRegistry,
    getTimeoutMs: () => number,
    onError: (error: unknown) => void,
    onPendingChange?: (
      prefix: string,
      candidates: readonly PendingCandidate[],
    ) => void,
  ) {
    this.registry = registry;
    this.getTimeoutMs = getTimeoutMs;
    this.onError = onError;
    this.onPendingChange = onPendingChange;
  }

  setModalHandler(handler: ((event: KeyboardEvent) => boolean) | null): void {
    this.modalHandler = handler;
    if (handler) {
      this.clearBuffer();
    }
  }

  setEscapeHandler(handler: (() => boolean) | null): void {
    this.escapeHandler = handler;
  }

  setSiteDisabled(disabled: boolean): void {
    this.siteDisabled = disabled;
    if (disabled) {
      this.clearBuffer();
    }
  }

  isSiteDisabled(): boolean {
    return this.siteDisabled;
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    window.addEventListener('keydown', this.handleKeyDown, true);
    window.addEventListener('popstate', this.runMatchingSiteInits);
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', this.runMatchingSiteInits, { once: true });
    } else {
      this.runMatchingSiteInits();
    }
  }

  runMatchingSiteInits = (): void => {
    const url = window.location.href;
    for (const rule of this.registry.getMatchingSiteRules(url)) {
      if (this.executedInitRules.has(rule)) continue;
      this.executedInitRules.add(rule);
      for (const cb of rule.onInitCallbacks) {
        try {
          cb();
        } catch (err) {
          this.onError(err);
        }
      }
    }
  };

  private clearBuffer(): void {
    const hadBuffer = this.buffer.length > 0;
    this.buffer = [];
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (hadBuffer) {
      this.onPendingChange?.('', []);
    }
  }

  private executeBinding(binding: KeyBinding, ctx?: KeyHandlerContext): void {
    this.clearBuffer();
    try {
      const result = binding.handler(ctx);
      if (result && typeof (result as Promise<void>).catch === 'function') {
        (result as Promise<void>).catch((err) => this.onError(err));
      }
    } catch (err) {
      this.onError(err);
    }
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (this.modalHandler) {
      if (this.modalHandler(event)) {
        return;
      }
    }

    const token = normalizeKeyboardEvent(event as KeyEventLike);
    if (!token) return;

    // Always allow toggleEnabled (default <Alt-s>) regardless of editable focus or disabled state
    if (this.buffer.length === 0) {
      const toggleBindings = this.registry.getToggleBindings();
      const toggleMatch = matchKeyBuffer([token], toggleBindings);
      if (toggleMatch.status === 'exact') {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) {
          this.executeBinding(toggleMatch.binding, {
            event,
            token,
            repeat: event.repeat,
          });
        }
        return;
      }
    }

    const activeEl = getDeepActiveElement();
    const pathTarget = event.composedPath()[0];
    const targetEl = pathTarget instanceof Element ? pathTarget : null;
    const inEditable = isEditableElement(activeEl) || isEditableElement(targetEl);

    if (inEditable) {
      if (token === '<Ctrl-[>') {
        event.preventDefault();
        event.stopPropagation();
        if (activeEl instanceof HTMLElement) {
          activeEl.blur();
        } else if (targetEl instanceof HTMLElement) {
          targetEl.blur();
        }
        this.clearBuffer();
      }
      return;
    }

    // Cancel pending key sequence with Esc or Ctrl-[
    if (this.buffer.length > 0 && (token === '<Esc>' || token === '<Ctrl-[>')) {
      event.preventDefault();
      event.stopPropagation();
      this.clearBuffer();
      return;
    }

    if (
      !this.siteDisabled &&
      this.buffer.length === 0 &&
      (token === '<Esc>' || token === '<Ctrl-[>') &&
      this.escapeHandler?.()
    ) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    const url = window.location.href;
    if (!this.siteDisabled) {
      this.runMatchingSiteInits();
    }
    const bindings = this.siteDisabled
      ? this.registry.getToggleBindings()
      : this.registry.resolveBindings(url);

    this.buffer.push(token);
    let result = matchKeyBuffer(this.buffer, bindings);

    // If multi-key buffer failed, retry with the latest single key
    if (result.status === 'none' && this.buffer.length > 1) {
      this.clearBuffer();
      this.buffer.push(token);
      result = matchKeyBuffer(this.buffer, bindings);
    }

    if (result.status === 'none') {
      this.clearBuffer();
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (result.status === 'exact') {
      this.executeBinding(result.binding, {
        event,
        token,
        repeat: event.repeat,
      });
      return;
    }

    if (this.timer !== null) {
      window.clearTimeout(this.timer);
    }

    const timeoutMs = this.getTimeoutMs();
    const candidates = getPendingCandidates(this.buffer, bindings);
    this.onPendingChange?.(serializeKeySequence(this.buffer), candidates);

    if (result.status === 'ambiguous') {
      const pendingBinding = result.binding;
      this.timer = window.setTimeout(() => {
        this.executeBinding(pendingBinding);
      }, timeoutMs);
    } else {
      // Keep unambiguous prefix candidate list visible long enough to read comfortably
      this.timer = window.setTimeout(() => {
        this.clearBuffer();
      }, Math.max(timeoutMs, 3500));
    }
  };
}
