'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Tree as Root, TreeItem, TreeItemContent, useDragAndDrop, useLocale } from 'react-aria-components';
import { Menu, MenuItem, MenuTrigger } from '../menu/Menu';
import { Popover } from '../popover/Popover';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Skeleton } from '../skeleton/Skeleton';
import { rx } from '../shared';
import type { ComponentPropsWithRef } from 'react';

export interface TreeNode {
  id: string;
  label: string;
  children?: readonly TreeNode[];
  load?: () => Promise<readonly TreeNode[]>;
  /** How many children `load` is likely to return: that many placeholder rows show while it runs,
   * so the branch opens to its final height. Defaults to 1. */
  expectedChildren?: number;
}
export interface TreeProps extends Omit<
  ComponentPropsWithRef<typeof Root<TreeNode>>,
  'children' | 'items' | 'onReorder'
> {
  strings?: Strings<'tree'>;
  nodes: readonly TreeNode[];
  /** Move keys before or after the target in your data source. */
  onReorder?: (keys: string[], target: string, position: 'before' | 'after') => void;
  /** Where the drag handle sits. `start` leads each row, before the disclosure chevron, which suits a
   * tree whose rows are all one line; `end` (the default) keeps it beside the row's Move menu. */
  handlePosition?: 'start' | 'end';
}
/** Arrow keys navigate, Space selects and typing finds a label. Enter on a drag handle starts keyboard reordering.
 * A branch that loads its children shows placeholder rows at the children's depth until they arrive. */
export function Tree({
  nodes,
  onReorder,
  handlePosition = 'end',
  className,
  defaultExpandedKeys,
  expandedKeys,
  onExpandedChange,
  selectionMode = 'single',
  strings,
  ...rest
}: TreeProps) {
  const m = useMessages('tree', strings);
  const { locale } = useLocale();
  const [announcement, announce] = useState('');
  const [local, setLocal] = useState(() => new Set(defaultExpandedKeys));
  const expanded = new Set(expandedKeys ?? local);
  const [loaded, setLoaded] = useState(new Map<string, readonly TreeNode[] | null>());
  const requests = useRef(new Set<string>());
  useEffect(() => {
    function visit(node: TreeNode) {
      if (!expanded.has(node.id)) return;
      const children = node.children ?? loaded.get(node.id);
      if (children) children.forEach(visit);
      else if (node.load && !requests.current.has(node.id) && !loaded.has(node.id)) {
        requests.current.add(node.id);
        announce(m.loadingItem(node.label));
        const finish = (items: readonly TreeNode[] | null) => {
          requests.current.delete(node.id);
          announce(items ? m.loadedItem(node.label, items.length, locale) : node.label + ' ' + m.retry);
          setLoaded((old) => new Map(old).set(node.id, items));
        };
        node.load().then(finish, () => finish(null));
      }
    }
    nodes.forEach(visit);
  });
  const { dragAndDropHooks } = useDragAndDrop<TreeNode>({
    getItems: (keys) => Array.from(keys, (key) => ({ 'text/plain': String(key) })),
    onReorder: (e) => {
      if (e.target.dropPosition !== 'on')
        onReorder?.([...e.keys].map(String), String(e.target.key), e.target.dropPosition);
    },
  });
  function branch(node: TreeNode, index: number, siblings: readonly TreeNode[]): ReactNode {
    const children = node.children ?? loaded.get(node.id);
    const lazy = node.load && !children;
    const handle = (
      <Button slot="drag" variant="ghost" iconOnly size="small" className="able-Tree-grip" aria-label={m.move(node.label)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="able-Tree-dots">
          <path d="M9 6h0M15 6h0M9 12h0M15 12h0M9 18h0M15 18h0" />
        </svg>
      </Button>
    );
    return (
      <TreeItem
        className="able-Tree-item"
        key={node.id}
        id={node.id}
        textValue={node.label}
        hasChildItems={!!(children?.length || lazy)}
      >
        <TreeItemContent>
          {({ level, isExpanded, hasChildItems, isSelected }) => (
            <div
              className="able-Tree-line"
              data-handle={onReorder ? handlePosition : undefined}
              style={{ paddingInlineStart: 'calc(' + Math.min(6, level - 1) + ' * var(--able-space-md))' }}
            >
              {onReorder && handlePosition === 'start' && handle}
              {hasChildItems ? (
                <Button
                  slot="chevron"
                  variant="ghost"
                  size="small"
                  iconOnly
                  aria-label={isExpanded ? m.collapse : m.expand}
                >
                  <Icon name={isExpanded ? 'chevron-down' : 'chevron-right'} data-flip="" />
                </Button>
              ) : (
                <span />
              )}
              <span>
                {node.label} <Icon name="check" style={{ visibility: isSelected ? undefined : 'hidden' }} />
              </span>
              {onReorder && handlePosition === 'end' && handle}
              {onReorder && siblings.length > 1 && (
                <MenuTrigger>
                  <Button size="small" iconOnly variant="ghost" aria-label={m.reorder(node.label)}>
                    <Icon name="more" />
                  </Button>
                  <Popover>
                    <Menu
                      aria-label={m.reorder(node.label)}
                      onAction={(key) => {
                        const up = key === 'up';
                        onReorder([node.id], siblings[index + (up ? -1 : 1)]!.id, up ? 'before' : 'after');
                      }}
                    >
                      <MenuItem id="up" isDisabled={index === 0}>
                        {m.moveUp}
                      </MenuItem>
                      <MenuItem id="down" isDisabled={index === siblings.length - 1}>
                        {m.moveDown}
                      </MenuItem>
                    </Menu>
                  </Popover>
                </MenuTrigger>
              )}
            </div>
          )}
        </TreeItemContent>
        {children?.map(branch)}
        {lazy &&
          expanded.has(node.id) &&
          children !== null &&
          Array.from({ length: Math.max(1, node.expectedChildren ?? 1) }, (_, i) => (
            <TreeItem
              key={node.id + '-pending-' + i}
              id={node.id + '-pending-' + i}
              textValue={m.loading}
              isDisabled
              className="able-Tree-item able-Tree-pending"
            >
              <TreeItemContent>
                {({ level }) => (
                  <div
                    className="able-Tree-line"
                    data-handle={onReorder ? handlePosition : undefined}
                    style={{ paddingInlineStart: 'calc(' + Math.min(6, level - 1) + ' * var(--able-space-md))' }}
                  >
                    {onReorder && handlePosition === 'start' && <span />}
                    <span />
                    <Skeleton style={{ inlineSize: 40 + ((i * 23) % 35) + '%' }} />
                  </div>
                )}
              </TreeItemContent>
            </TreeItem>
          ))}
        {lazy && expanded.has(node.id) && children === null && (
          <TreeItem id={node.id + '-pending'} textValue={m.retry}>
            <TreeItemContent>
              <Button
                onPress={() =>
                  setLoaded((old) => {
                    const next = new Map(old);
                    next.delete(node.id);
                    return next;
                  })
                }
              >
                {m.retry}
              </Button>
            </TreeItemContent>
          </TreeItem>
        )}
      </TreeItem>
    );
  }

  return (
    <>
      <Root
        {...rest}
        className={rx('able-Tree', className)}
        selectionMode={selectionMode}
        expandedKeys={expanded}
        onExpandedChange={(keys) => {
          setLocal(keys);
          onExpandedChange?.(keys);
        }}
        dragAndDropHooks={onReorder ? dragAndDropHooks : undefined}
      >
        {nodes.map(branch)}
      </Root>
      <span className="able-visually-hidden" role="status" aria-atomic="true">{announcement}</span>
    </>
  );
}
