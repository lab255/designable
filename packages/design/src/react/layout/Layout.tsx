import type { ComponentPropsWithRef, CSSProperties, ElementType } from 'react';
import { cx, space, type Space } from '../shared';

type Align = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
type Justify = 'start' | 'center' | 'end' | 'between';

interface FlexOwnProps {
  /** Space between children. Prefer the semantic spaces. */
  gap?: Space;
  align?: Align;
  justify?: Justify;
}

type Polymorphic<T extends ElementType, Own> = Own & { as?: T } & Omit<ComponentPropsWithRef<T>, keyof Own | 'as'>;

function vars(style: CSSProperties | undefined, entries: Record<string, string | number | undefined>): CSSProperties {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(entries)) if (value !== undefined) out[key] = value;
  return { ...out, ...style };
}

export type StackProps<T extends ElementType = 'div'> = Polymorphic<T, FlexOwnProps>;

/** A vertical run of children with one consistent gap. Defaults to the space between sibling controls. */
export function Stack<T extends ElementType = 'div'>({ as, gap = 'control', align, justify, className, style, ...rest }: StackProps<T>) {
  const Tag: ElementType = as ?? 'div';
  return (
    <Tag
      {...rest}
      className={cx('able-Stack', className)}
      data-align={align}
      data-justify={justify}
      style={vars(style, { '--able-_gap': space(gap) })}
    />
  );
}

export type InlineProps<T extends ElementType = 'div'> = Polymorphic<T, FlexOwnProps & {
  /** Let children wrap onto further lines. On by default. */
  wrap?: boolean;
}>;

/** A horizontal run of children that wraps. Centre-aligned by default. */
export function Inline<T extends ElementType = 'div'>({ as, gap = 'control', align = 'center', justify, wrap = true, className, style, ...rest }: InlineProps<T>) {
  const Tag: ElementType = as ?? 'div';
  return (
    <Tag
      {...rest}
      className={cx('able-Inline', className)}
      data-align={align}
      data-justify={justify}
      data-nowrap={wrap ? undefined : ''}
      style={vars(style, { '--able-_gap': space(gap) })}
    />
  );
}

export type GridProps<T extends ElementType = 'div'> = Polymorphic<T, {
  gap?: Space;
  /** A fixed number of equal columns. Collapses to one column on narrow containers. */
  columns?: 1 | 2 | 3 | 4 | 5 | 6 | 12;
  /** Fit as many columns of at least this width as the container allows, e.g. `"18rem"`. */
  minColumnWidth?: string;
  align?: Align;
}>;

/** A responsive grid. Give it either a column count or a minimum column width. */
export function Grid<T extends ElementType = 'div'>({ as, gap = 'lg', columns, minColumnWidth, align, className, style, ...rest }: GridProps<T>) {
  const Tag: ElementType = as ?? 'div';
  return (
    <Tag
      {...rest}
      className={cx('able-Grid', className)}
      data-align={align}
      data-mode={minColumnWidth ? 'fit' : 'fixed'}
      style={vars(style, {
        '--able-_gap': space(gap),
        '--able-_columns': columns,
        '--able-_min': minColumnWidth,
      })}
    />
  );
}

export type ContainerProps<T extends ElementType = 'div'> = Polymorphic<T, {
  /** The widest the content may grow. `prose` is a comfortable reading measure. */
  width?: 'prose' | 'narrow' | 'regular' | 'wide' | 'full';
}>;

/** Centres content, applies the page gutter and caps the line length. */
export function Container<T extends ElementType = 'div'>({ as, width = 'regular', className, ...rest }: ContainerProps<T>) {
  const Tag: ElementType = as ?? 'div';
  return <Tag {...rest} className={cx('able-Container', className)} data-width={width} />;
}

export type DividerProps = Omit<ComponentPropsWithRef<'hr'>, 'children'> & {
  orientation?: 'horizontal' | 'vertical';
};

/** A hairline between groups. Decorative unless given a role. */
export function Divider({ orientation = 'horizontal', className, ...rest }: DividerProps) {
  return (
    <hr
      aria-orientation={orientation === 'vertical' ? 'vertical' : undefined}
      {...rest}
      className={cx('able-Divider', className)}
      data-orientation={orientation}
    />
  );
}
