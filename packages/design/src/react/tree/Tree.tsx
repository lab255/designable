'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Tree as Root, TreeItem, TreeItemContent, useDragAndDrop } from 'react-aria-components';
import { Menu, MenuItem, MenuTrigger } from '../menu/Menu';
import { Popover } from '../popover/Popover';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { rx } from '../shared';
import type { ComponentPropsWithRef } from 'react';
export interface TreeNode {
  id: string;
  label: string;
  children?: readonly TreeNode[];
  load?: () => Promise<readonly TreeNode[]>;
}
export interface TreeProps extends Omit<
  ComponentPropsWithRef<typeof Root<TreeNode>>,
  'children' | 'items' | 'onReorder'
> {
  strings?: Strings<'tree'>;
  nodes: readonly TreeNode[];
  /** Move keys before or after the target in your data source. */
  onReorder?: (keys: string[], target: string, position: 'before' | 'after') => void;
}
/** Arrow keys navigate, Space selects and typing finds a label. Enter on a drag handle starts keyboard reordering. */
export function Tree({
  nodes,
  onReorder,
  className,
  defaultExpandedKeys,
  expandedKeys,
  onExpandedChange,
  selectionMode = 'single',
  strings,
  ...rest
}: TreeProps) {
  const m = useMessages('tree', strings);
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
        const finish = (items: readonly TreeNode[] | null) => {
          requests.current.delete(node.id);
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
              style={{ paddingInlineStart: 'calc(' + Math.min(6, level - 1) + ' * var(--able-space-md))' }}
            >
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
              {onReorder && (
                <Button slot="drag" variant="ghost" iconOnly size="small" aria-label={m.move(node.label)}>
                  <Icon name="menu" />
                </Button>
              )}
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
        {lazy && expanded.has(node.id) && (
          <TreeItem
            id={node.id + '-pending'}
            textValue={children === null ? m.retry : m.loading}
            isDisabled={children !== null}
          >
            <TreeItemContent>
              {children === null ? (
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
              ) : (
                <span role="status">{m.loadingItem(node.label)}</span>
              )}
            </TreeItemContent>
          </TreeItem>
        )}
      </TreeItem>
    );
  }

  return (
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
  );
}
