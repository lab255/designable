/**
 * The model behind `PaneLayout`: a binary tree of splits whose leaves are
 * groups of tabbed panes. It is plain JSON, so it can be stored, sent and
 * restored as it is. Every function here is pure and returns a new tree.
 */

/** A set of panes shown as tabs, one at a time. */
export interface PaneGroupNode {
  type: 'group';
  id: string;
  /** Pane ids in tab order. */
  panes: string[];
  /** The pane on show. Defaults to the first. */
  selected?: string;
}

/** Two nodes side by side (`horizontal`) or one above the other (`vertical`). */
export interface PaneSplitNode {
  type: 'split';
  id: string;
  orientation: 'horizontal' | 'vertical';
  /** Size of the first child, in percent. */
  size: number;
  children: [PaneLayoutNode, PaneLayoutNode];
}

export type PaneLayoutNode = PaneGroupNode | PaneSplitNode;

/** Where a pane lands beside a group: `start` and `end` follow the reading direction. */
export type PaneEdge = 'start' | 'end' | 'top' | 'bottom';

/** Groups in reading order: start before end, top before bottom. */
export function paneGroups(node: PaneLayoutNode): PaneGroupNode[] {
  return node.type === 'group' ? [node] : [...paneGroups(node.children[0]), ...paneGroups(node.children[1])];
}

/** The group that holds a pane. */
export function groupOfPane(node: PaneLayoutNode, pane: string): PaneGroupNode | undefined {
  return paneGroups(node).find((g) => g.panes.includes(pane));
}

/** The pane a group shows. */
export function selectedPane(group: PaneGroupNode): string | undefined {
  return group.selected && group.panes.includes(group.selected) ? group.selected : group.panes[0];
}

function ids(node: PaneLayoutNode): string[] {
  return node.type === 'group' ? [node.id] : [node.id, ...ids(node.children[0]), ...ids(node.children[1])];
}

function freshId(node: PaneLayoutNode, prefix: string) {
  const taken = new Set(ids(node));
  let n = 1;
  while (taken.has(prefix + n)) n += 1;
  return prefix + n;
}

function map(node: PaneLayoutNode, fn: (node: PaneLayoutNode) => PaneLayoutNode): PaneLayoutNode {
  const next = node.type === 'split' ? { ...node, children: [map(node.children[0], fn), map(node.children[1], fn)] as [PaneLayoutNode, PaneLayoutNode] } : node;
  return fn(next);
}

/** Drop empty groups and the splits they leave with one child. The root group may be empty. */
function prune(node: PaneLayoutNode): PaneLayoutNode | null {
  if (node.type === 'group') return node.panes.length ? node : null;
  const a = prune(node.children[0]);
  const b = prune(node.children[1]);
  if (a && b) return { ...node, children: [a, b] };
  return a ?? b;
}

function tidy(node: PaneLayoutNode, fallbackGroup: string): PaneLayoutNode {
  return prune(node) ?? { type: 'group', id: fallbackGroup, panes: [] };
}

function without(node: PaneLayoutNode, pane: string): PaneLayoutNode {
  return map(node, (n) => {
    if (n.type !== 'group' || !n.panes.includes(pane)) return n;
    const at = n.panes.indexOf(pane);
    const panes = n.panes.filter((p) => p !== pane);
    // Closing the pane on show shows its neighbour, as a tab bar does.
    const selected = selectedPane(n) === pane ? panes[Math.min(at, panes.length - 1)] : n.selected;
    return { ...n, panes, selected };
  });
}

/** Show a pane in its group. */
export function selectPane(layout: PaneLayoutNode, pane: string): PaneLayoutNode {
  return map(layout, (n) => (n.type === 'group' && n.panes.includes(pane) && n.selected !== pane ? { ...n, selected: pane } : n));
}

/**
 * Move a pane into a group at a tab index (the end by default) and show it.
 * Within its own group this reorders it.
 */
export function movePane(layout: PaneLayoutNode, pane: string, group: string, index?: number): PaneLayoutNode {
  const from = groupOfPane(layout, pane);
  const target = paneGroups(layout).find((g) => g.id === group);
  if (!from || !target) return layout;
  let at = index ?? target.panes.length;
  // An index counts the tabs as they are now; the pane's own slot goes away first.
  if (from.id === group && target.panes.indexOf(pane) < at) at -= 1;
  const removed = without(layout, pane);
  const placed = map(removed, (n) => {
    if (n.type !== 'group' || n.id !== group) return n;
    const panes = [...n.panes];
    panes.splice(Math.max(0, Math.min(at, panes.length)), 0, pane);
    return { ...n, panes, selected: pane };
  });
  return tidy(placed, from.id);
}

/**
 * Move a pane out into a new group beside `group`, splitting that group's
 * space in half. Splitting a group from its only pane does nothing.
 */
export function splitPane(layout: PaneLayoutNode, pane: string, group: string, edge: PaneEdge): PaneLayoutNode {
  const from = groupOfPane(layout, pane);
  const target = paneGroups(layout).find((g) => g.id === group);
  if (!from || !target || (from.id === group && from.panes.length < 2)) return layout;
  const fresh: PaneGroupNode = { type: 'group', id: freshId(layout, 'group-'), panes: [pane], selected: pane };
  const splitId = freshId(layout, 'split-');
  const removed = without(layout, pane);
  const placed = map(removed, (n) => {
    if (n.type !== 'group' || n.id !== group) return n;
    const first = edge === 'start' || edge === 'top';
    return {
      type: 'split',
      id: splitId,
      orientation: edge === 'start' || edge === 'end' ? 'horizontal' : 'vertical',
      size: 50,
      children: first ? [fresh, n] : [n, fresh],
    };
  });
  return tidy(placed, from.id);
}

/** Remove a pane. A group left empty goes, and its neighbour takes the space. */
export function closePane(layout: PaneLayoutNode, pane: string): PaneLayoutNode {
  const from = groupOfPane(layout, pane);
  if (!from) return layout;
  return tidy(without(layout, pane), from.id);
}

/**
 * Add a pane that is not in the layout, or show it if it is. It joins `group`
 * when given, otherwise the first group.
 */
export function openPane(layout: PaneLayoutNode, pane: string, group?: string): PaneLayoutNode {
  if (groupOfPane(layout, pane)) return selectPane(layout, pane);
  const target = paneGroups(layout).find((g) => g.id === group) ?? paneGroups(layout)[0]!;
  return map(layout, (n) => (n === target ? { ...target, panes: [...target.panes, pane], selected: pane } : n));
}

/** Set the size of a split's first child, in percent. */
export function resizeSplit(layout: PaneLayoutNode, split: string, size: number): PaneLayoutNode {
  return map(layout, (n) => (n.type === 'split' && n.id === split && n.size !== size ? { ...n, size } : n));
}

/** Whether a value read back from storage or the network is a layout. */
export function isPaneLayout(value: unknown): value is PaneLayoutNode {
  if (!value || typeof value !== 'object') return false;
  const n = value as Record<string, unknown>;
  if (typeof n.id !== 'string') return false;
  if (n.type === 'group') return Array.isArray(n.panes) && n.panes.every((p) => typeof p === 'string') && (n.selected === undefined || typeof n.selected === 'string');
  return (
    n.type === 'split' &&
    (n.orientation === 'horizontal' || n.orientation === 'vertical') &&
    typeof n.size === 'number' &&
    Number.isFinite(n.size) &&
    Array.isArray(n.children) &&
    n.children.length === 2 &&
    n.children.every(isPaneLayout)
  );
}
