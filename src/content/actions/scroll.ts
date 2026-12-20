import type { KeyHandlerContext } from '../key-engine.ts';

function isScrollableY(el: Element): boolean {
  if (el.scrollHeight <= el.clientHeight + 1) {
    return false;
  }
  const style = window.getComputedStyle(el);
  const overflowY = style.overflowY;
  return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
}

function getRootScroller(): Element {
  return document.scrollingElement ?? document.documentElement ?? document.body;
}

function isRootScroller(el: Element): boolean {
  return (
    el === document.scrollingElement ||
    el === document.documentElement ||
    el === document.body
  );
}

function getCurrentScrollTop(el: Element): number {
  return isRootScroller(el) ? window.scrollY : el.scrollTop;
}

function getMaxScrollTop(el: Element): number {
  if (isRootScroller(el)) {
    const root = getRootScroller();
    return Math.max(0, root.scrollHeight - window.innerHeight);
  }
  return Math.max(0, el.scrollHeight - el.clientHeight);
}

function setScrollTopInstant(el: Element, top: number): void {
  if (isRootScroller(el)) {
    window.scrollTo({ top, behavior: 'instant' });
  } else {
    el.scrollTop = top;
  }
}

interface CoastState {
  kind: 'coast';
  target: Element;
  startY: number;
  destY: number;
  startTime: number;
  durationMs: number;
  rafId: number;
}

interface HoldState {
  kind: 'hold';
  target: Element;
  code: string;
  direction: 1 | -1;
  speedPxPerSec: number;
  minTargetY: number;
  tapCoastMs: number;
  releaseCoastPx: number;
  lastFrameTime: number;
  rafId: number;
}

type ScrollAnimState = CoastState | HoldState;

let activeAnim: ScrollAnimState | null = null;
let listenersAttached = false;

function cancelScrollAnimation(): void {
  if (activeAnim !== null) {
    window.cancelAnimationFrame(activeAnim.rafId);
    activeAnim = null;
  }
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function startCoastTo(target: Element, destY: number, durationMs: number): void {
  const maxY = getMaxScrollTop(target);
  const clampedDest = Math.max(0, Math.min(maxY, destY));
  const currentY = getCurrentScrollTop(target);

  if (Math.abs(clampedDest - currentY) < 1) {
    cancelScrollAnimation();
    setScrollTopInstant(target, clampedDest);
    return;
  }

  cancelScrollAnimation();

  const state: CoastState = {
    kind: 'coast',
    target,
    startY: currentY,
    destY: clampedDest,
    startTime: performance.now(),
    durationMs,
    rafId: 0,
  };

  const step = (now: number) => {
    if (activeAnim !== state) return;
    const elapsed = now - state.startTime;
    const progress = Math.min(1, elapsed / state.durationMs);
    const nextY = state.startY + (state.destY - state.startY) * easeOutCubic(progress);
    setScrollTopInstant(state.target, nextY);

    if (progress < 1) {
      state.rafId = window.requestAnimationFrame(step);
    } else {
      activeAnim = null;
    }
  };

  activeAnim = state;
  state.rafId = window.requestAnimationFrame(step);
}

function handleKeyUp(event: KeyboardEvent): void {
  if (!activeAnim || activeAnim.kind !== 'hold') return;
  if (event.code !== activeAnim.code) return;

  const held = activeAnim;
  const currentY = getCurrentScrollTop(held.target);
  const reachedMinTarget =
    held.direction > 0
      ? currentY >= held.minTargetY - 1
      : currentY <= held.minTargetY + 1;

  if (!reachedMinTarget) {
    // Quick tap: smoothly finish scrolling to the exact step size
    startCoastTo(held.target, held.minTargetY, held.tapCoastMs);
  } else {
    // Released after continuous hold: brief gentle brake
    startCoastTo(
      held.target,
      currentY + held.direction * held.releaseCoastPx,
      75,
    );
  }
}

function ensureListeners(): void {
  if (listenersAttached) return;
  listenersAttached = true;
  window.addEventListener('keyup', handleKeyUp, true);
  window.addEventListener('blur', cancelScrollAnimation);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelScrollAnimation();
  });
  window.addEventListener('wheel', cancelScrollAnimation, { passive: true, capture: true });
  window.addEventListener('touchstart', cancelScrollAnimation, { passive: true, capture: true });
  window.addEventListener('mousedown', cancelScrollAnimation, { passive: true, capture: true });
}

function findScrollTarget(deltaY: number): Element {
  const root = getRootScroller();
  let node: Element | null = document.activeElement;

  while (node && node !== document.body && node !== document.documentElement) {
    if (isScrollableY(node)) {
      const canScrollDown = deltaY > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1;
      const canScrollUp = deltaY < 0 && node.scrollTop > 0;
      if (canScrollDown || canScrollUp) {
        return node;
      }
    }
    node = node.parentElement;
  }

  const rootCanDown = deltaY > 0 && root.scrollTop + root.clientHeight < root.scrollHeight - 1;
  const rootCanUp = deltaY < 0 && root.scrollTop > 0;
  if (rootCanDown || rootCanUp) {
    return root;
  }

  const centerEl = document.elementFromPoint(
    Math.floor(window.innerWidth / 2),
    Math.floor(window.innerHeight / 2),
  );
  let cur: Element | null = centerEl;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    if (isScrollableY(cur)) {
      return cur;
    }
    cur = cur.parentElement;
  }

  return root;
}

function triggerContinuousScroll(opts: {
  deltaY: number;
  speedPxPerSec: number;
  tapCoastMs: number;
  releaseCoastPx: number;
  smooth: boolean;
  ctx?: KeyHandlerContext;
}): void {
  const { deltaY, speedPxPerSec, tapCoastMs, releaseCoastPx, smooth, ctx } = opts;
  const direction: 1 | -1 = deltaY >= 0 ? 1 : -1;
  const code = ctx?.event?.code;

  if (!smooth) {
    cancelScrollAnimation();
    const target = findScrollTarget(deltaY);
    const nextY = Math.max(
      0,
      Math.min(getMaxScrollTop(target), getCurrentScrollTop(target) + deltaY),
    );
    setScrollTopInstant(target, nextY);
    return;
  }

  ensureListeners();

  // While already gliding continuously for this held key, ignore OS key-repeat events
  if (ctx?.repeat && activeAnim?.kind === 'hold' && code && activeAnim.code === code) {
    return;
  }

  const target = findScrollTarget(deltaY);
  const maxY = getMaxScrollTop(target);
  const currentY = getCurrentScrollTop(target);

  // If called without a keyboard event code (or synthetic call), use coast animation
  if (!code) {
    const baseY =
      activeAnim?.kind === 'coast' && activeAnim.target === target
        ? activeAnim.destY
        : currentY;
    startCoastTo(target, baseY + deltaY, tapCoastMs);
    return;
  }

  // Accumulate minimum tap distance if user taps rapidly while previous tap is coasting
  const baseForMinTarget =
    activeAnim?.kind === 'coast' && activeAnim.target === target
      ? activeAnim.destY
      : currentY;
  const minTargetY = Math.max(0, Math.min(maxY, baseForMinTarget + deltaY));

  cancelScrollAnimation();

  const state: HoldState = {
    kind: 'hold',
    target,
    code,
    direction,
    speedPxPerSec,
    minTargetY,
    tapCoastMs,
    releaseCoastPx,
    lastFrameTime: performance.now(),
    rafId: 0,
  };

  // Immediate first-frame micro-impulse so the first frame responds with zero perceived lag
  const firstStep = Math.min(Math.abs(deltaY), speedPxPerSec * 0.016);
  setScrollTopInstant(
    target,
    Math.max(0, Math.min(maxY, currentY + direction * firstStep)),
  );

  const step = (now: number) => {
    if (activeAnim !== state) return;
    const dtSec = Math.min(0.05, Math.max(0, (now - state.lastFrameTime) / 1000));
    state.lastFrameTime = now;

    const cur = getCurrentScrollTop(state.target);
    const limit = getMaxScrollTop(state.target);
    const next = Math.max(
      0,
      Math.min(limit, cur + state.direction * state.speedPxPerSec * dtSec),
    );
    setScrollTopInstant(state.target, next);

    if ((state.direction > 0 && next >= limit) || (state.direction < 0 && next <= 0)) {
      activeAnim = null;
      return;
    }

    state.rafId = window.requestAnimationFrame(step);
  };

  activeAnim = state;
  state.rafId = window.requestAnimationFrame(step);
}

export function scrollByY(
  deltaY: number,
  smooth = true,
  ctx?: KeyHandlerContext,
): void {
  const stepAbs = Math.max(40, Math.abs(deltaY));
  triggerContinuousScroll({
    deltaY,
    speedPxPerSec: stepAbs * 8,
    tapCoastMs: 110,
    releaseCoastPx: 32,
    smooth,
    ctx,
  });
}

export function scrollHalfPage(
  direction: 1 | -1,
  smooth = true,
  ctx?: KeyHandlerContext,
): void {
  const step = Math.max(120, Math.floor(window.innerHeight * 0.5));
  triggerContinuousScroll({
    deltaY: step * direction,
    speedPxPerSec: Math.max(1800, window.innerHeight * 2.8),
    tapCoastMs: 150,
    releaseCoastPx: 56,
    smooth,
    ctx,
  });
}

export function scrollToTop(smooth = true): void {
  const target = findScrollTarget(-1);
  if (!smooth) {
    cancelScrollAnimation();
    setScrollTopInstant(target, 0);
    return;
  }
  ensureListeners();
  startCoastTo(target, 0, 180);
}

export function scrollToBottom(smooth = true): void {
  const target = findScrollTarget(1);
  const maxY = getMaxScrollTop(target);
  if (!smooth) {
    cancelScrollAnimation();
    setScrollTopInstant(target, maxY);
    return;
  }
  ensureListeners();
  startCoastTo(target, maxY, 180);
}
