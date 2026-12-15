import type { ComponentPropsWithRef, ElementType } from 'react';
import { cx } from '../shared';

export type TextRole =
  | 'display1' | 'display2' | 'display3'
  | 'large-title' | 'title1' | 'title2' | 'title3'
  | 'headline' | 'lead' | 'body' | 'callout' | 'footnote' | 'caption' | 'overline';

export type TextTone =
  | 'primary' | 'secondary' | 'tertiary'
  | 'accent' | 'danger' | 'success' | 'warning' | 'info' | 'inherit';

interface TextOwnProps {
  /** The type role. Sets size, line height, weight and tracking together. */
  role?: TextRole;
  tone?: TextTone;
  align?: 'start' | 'center' | 'end';
  /** Truncate to this many lines with an ellipsis. */
  lines?: number;
  /** Tabular numerals, for values that change in place. */
  numeric?: boolean;
  /** Use the monospace family. */
  mono?: boolean;
}

export type TextProps<T extends ElementType = 'span'> = TextOwnProps & { as?: T } & Omit<
    ComponentPropsWithRef<T>,
    keyof TextOwnProps | 'as' | 'role'
  >;

/** Text in one of the system's type roles. Renders a `span` unless told otherwise. */
export function Text<T extends ElementType = 'span'>({
  as,
  role = 'body',
  tone,
  align,
  lines,
  numeric,
  mono,
  className,
  style,
  ...rest
}: TextProps<T>) {
  const Tag: ElementType = as ?? (role === 'lead' || role === 'body' ? 'p' : 'span');
  return (
    <Tag
      {...rest}
      className={cx('able-Text', className)}
      data-role={role}
      data-tone={tone}
      data-align={align}
      data-numeric={numeric || undefined}
      data-mono={mono || undefined}
      data-clamp={lines ? '' : undefined}
      style={lines ? { ...style, '--able-_lines': lines } : style}
    />
  );
}

const headingRoles = ['large-title', 'title1', 'title2', 'title3', 'headline', 'headline'] as const;

export type HeadingProps = Omit<TextProps<'h2'>, 'as'> & {
  /** The document outline level, 1–6. Independent of how large it looks. */
  level?: 1 | 2 | 3 | 4 | 5 | 6;
};

/**
 * A heading. `level` is the outline; `role` is the look. They default to
 * matching, and are separate so the outline never bends to the design.
 */
export function Heading({ level = 2, role, ...rest }: HeadingProps) {
  const Tag = `h${level}` as 'h2';
  return <Text as={Tag} role={role ?? headingRoles[level - 1]} {...rest} />;
}
