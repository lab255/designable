import { describe, expect, it } from 'vitest';
import { closePane, isPaneLayout, movePane, openPane, paneGroups, resizeSplit, selectPane, splitPane, type PaneLayoutNode } from './layout';

const two: PaneLayoutNode = {
  type: 'split',
  id: 'split-1',
  orientation: 'horizontal',
  size: 60,
  children: [
    { type: 'group', id: 'left', panes: ['schema', 'query'], selected: 'query' },
    { type: 'group', id: 'right', panes: ['results'] },
  ],
};

describe('pane layout model', () => {
  it('lists groups in reading order', () => {
    expect(paneGroups(two).map((g) => g.id)).toEqual(['left', 'right']);
  });

  it('reorders within a group, counting indices before the move', () => {
    const next = movePane(two, 'schema', 'left', 2);
    expect(paneGroups(next)[0]).toMatchObject({ panes: ['query', 'schema'], selected: 'schema' });
    expect(movePane(next, 'schema', 'left', 0)).toMatchObject({ children: [{ panes: ['schema', 'query'] }, {}] });
  });

  it('moves between groups and removes a group left empty', () => {
    const next = movePane(two, 'results', 'left', 1);
    expect(next).toEqual({ type: 'group', id: 'left', panes: ['schema', 'results', 'query'], selected: 'results' });
  });

  it('splits a pane out beside a group, half and half', () => {
    const next = splitPane(two, 'query', 'right', 'bottom');
    expect(paneGroups(next).map((g) => g.panes)).toEqual([['schema'], ['results'], ['query']]);
    const right = (next as Extract<PaneLayoutNode, { type: 'split' }>).children[1];
    expect(right).toMatchObject({ type: 'split', orientation: 'vertical', size: 50 });
    expect(paneGroups(next)[0]!.selected).toBe('schema');
  });

  it('does not split a group from its only pane', () => {
    expect(splitPane(two, 'results', 'right', 'end')).toBe(two);
  });

  it('closes a pane, collapsing its split when the group empties', () => {
    expect(closePane(two, 'results')).toEqual(paneGroups(two)[0]);
    const empty = closePane(closePane(closePane(two, 'results'), 'schema'), 'query');
    expect(empty).toEqual({ type: 'group', id: 'left', panes: [] });
  });

  it('opens a pane in the first group or shows it where it is', () => {
    expect(paneGroups(openPane(two, 'history'))[0]).toMatchObject({ panes: ['schema', 'query', 'history'], selected: 'history' });
    expect(paneGroups(openPane(two, 'schema'))[0]!.selected).toBe('schema');
    expect(paneGroups(selectPane(two, 'schema'))[0]!.selected).toBe('schema');
  });

  it('resizes a split and checks stored values', () => {
    expect(resizeSplit(two, 'split-1', 30)).toMatchObject({ size: 30 });
    expect(isPaneLayout(JSON.parse(JSON.stringify(two)))).toBe(true);
    expect(isPaneLayout({ type: 'split', id: 'x', orientation: 'diagonal', size: 50, children: [] })).toBe(false);
  });
});
