import type { ComponentPropsWithRef, ReactNode } from 'react';
import type { TextureKind } from '../../kit/kit';
import { Texture } from '../../react/texture/Texture';
import { Container, type ContainerProps } from '../../react/layout/Layout';
import { cx } from '../../react/shared';
import { Heading, Text, type TextRole } from '../../react/text/Text';

export interface SectionProps extends ComponentPropsWithRef<'section'> {
  /**
   * The ground the section sits on.
   * - `plain`: the page.
   * - `muted`: a quiet band, one step off the page.
   * - `inverse`: a dark band, with everything on it re-solved for dark.
   */
  tone?: 'plain' | 'muted' | 'inverse';
  /** Use the kit pattern or a replacement here. False gives a flat band.
   * By default only a plain band lets the page texture through. */
  texture?: boolean | TextureKind;
  /** The widest its content may grow. */
  width?: ContainerProps['width'];
  /** Vertical rhythm. `regular` is the fluid `--able-space-section`. */
  padding?: 'none' | 'compact' | 'regular';
  /** Skip the built-in container, for content that runs edge to edge. */
  bleed?: boolean;
}

/**
 * A band of a marketing page: consistent vertical rhythm, a centred
 * container, and the ground it sits on. Every page section is built on it.
 *
 * In technical kits a section draws its structure: a hairline across the
 * top, guide lines down the edges of the grid, and a crop mark where they
 * meet. Friendly kits separate sections with space alone. It is also a
 * size container, so sections respond to the room they are given rather
 * than to the window.
 */
export function Section({ tone = 'plain', texture, width = 'regular', padding = 'regular', bleed, className, children, ...rest }: SectionProps) {
  return (
    <section
      {...rest}
      className={cx('able-Section', className)}
      data-tone={tone}
      data-able-inverse={tone === 'inverse' ? '' : undefined}
      data-width={width}
      data-padding={padding}
      data-texture={texture}
    >
      {texture && <Texture kind={texture === true ? undefined : texture} />}
      {bleed ? <div className="able-Section-inner">{children}</div> : <Container width={width} className="able-Section-inner">{children}</Container>}
    </section>
  );
}

export interface SectionHeaderProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  /** A short label above the title: the category, not a sentence. */
  overline?: ReactNode;
  /**
   * A figure shown before the overline in technical kits, such as `01`.
   * Decorative: friendly kits do not show it and assistive technology skips it.
   */
  index?: string;
  title: ReactNode;
  /** One or two sentences under the title. */
  lead?: ReactNode;
  /** Buttons or links under the lead. */
  actions?: ReactNode;
  align?: 'start' | 'center';
  /** The title's level in the document outline. */
  level?: 1 | 2 | 3;
  /** How large the title looks. Independent of `level`. */
  size?: TextRole;
  /** The id of the title, for a section's `aria-labelledby`. */
  titleId?: string;
}

/**
 * The overline, title and lead that open a section. A plain group, not a
 * `header` element: used outside a section, that would be read as a second
 * page banner.
 */
export function SectionHeader({ overline, index, title, lead, actions, align = 'start', level = 2, size = 'display3', titleId, className, ...rest }: SectionHeaderProps) {
  return (
    <div {...rest} className={cx('able-SectionHeader', className)} data-align={align}>
      {overline != null && (
        <p className="able-SectionHeader-overline">
          {index != null && <span className="able-SectionHeader-index" aria-hidden="true">{index}</span>}
          <span>{overline}</span>
        </p>
      )}
      <Heading id={titleId} level={level} role={size} className="able-SectionHeader-title">{title}</Heading>
      {lead != null && <Text role="lead" tone="secondary" className="able-SectionHeader-lead">{lead}</Text>}
      {actions != null && <div className="able-SectionHeader-actions">{actions}</div>}
    </div>
  );
}
