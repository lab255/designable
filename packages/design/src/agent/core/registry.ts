import type { AgentValue, RevealResult } from './types';

export interface ScopeOptions {
  read?(id: string): AgentValue;
  reveal?(id: string): RevealResult | Promise<RevealResult>;
  /** Position in the current sort order, including unmounted rows. */
  indexOf?(id: string): number;
}
export const scopeOf = (id: string) => id.split('/')[0]!;

export function targetFocus(node: HTMLElement) {
  if (node.matches('[role=row],button,input,textarea')) return node;
  return node.closest<HTMLElement>('[data-grid-column], [role=gridcell], [role=rowheader]') ??
    node.querySelector<HTMLElement>('input:not(:disabled):not([type=hidden]),textarea:not(:disabled),[contenteditable=true]') ??
    node.querySelector<HTMLElement>('button:not(:disabled):not(.able-AgentMarker),a[href],[tabindex="0"]') ?? node;
}

/** Mounted nodes are a cache. Change records live independently of this registry. */
export class TargetRegistry {
  nodes = new Map<string, HTMLElement>();
  scopes = new Map<string, ScopeOptions>();
  private focus = new Map<string, () => HTMLElement | null>();
  private listeners = new Set<() => void>();
  observe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  registerAgentTarget = (id: string, node: HTMLElement, focus?: () => HTMLElement | null) => {
    this.nodes.set(id, node);
    if (focus) this.focus.set(id, focus);
    else this.focus.delete(id);
    this.listeners.forEach(fn => fn());
    return () => {
      if (this.nodes.get(id) !== node) return;
      this.nodes.delete(id);
      this.focus.delete(id);
      this.listeners.forEach(fn => fn());
    };
  };
  waitForTarget = (id: string) => new Promise<HTMLElement>((resolve, reject) => {
    const timer = setTimeout(() => { remove(); reject(new Error(id)); }, 1000);
    const check = () => {
      const node = this.nodes.get(id);
      if (node) { clearTimeout(timer); remove(); resolve(node); }
    };
    const remove = this.observe(check);
    check();
  });
  focusTarget = (id: string, fallback?: HTMLElement, machine = false) => {
    const node = this.nodes.get(id) ?? fallback;
    if (!node) return;
    const candidate = targetFocus(node);
    const focus = this.focus.get(id)?.() ?? (machine && candidate.matches('button,[role=button]') ? node : candidate);
    const style = getComputedStyle(focus);
    const still = !Number(style.getPropertyValue('--able-expression')) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    focus.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: still ? 'instant' : 'smooth' });
    if (focus.tabIndex < 0 && !focus.hasAttribute('tabindex')) focus.tabIndex = -1;
    focus.focus({ preventScroll: true });
    return focus;
  };
  reveal = async (id: string, reason: string, machine = false): Promise<RevealResult> => {
    try {
      const result = await this.scopes.get(scopeOf(id))?.reveal?.(id);
      if (result && result.status !== 'shown') return result;
      const node = this.focusTarget(id, result?.node ?? await this.waitForTarget(id), machine);
      if (node) return { status: 'shown', node };
    } catch { /* A route or virtual row disappeared. */ }
    return { status: 'gone', reason };
  };
}
