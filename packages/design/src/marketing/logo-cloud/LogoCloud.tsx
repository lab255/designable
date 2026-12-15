'use client';

import { useId, type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
import { cx } from '../../react/shared';
import { Marquee } from '../marquee/Marquee';
import { RevealGroup } from '../reveal/Reveal';
import { Section, type SectionProps } from '../section/Section';

export interface LogoCloudProps extends Omit<SectionProps, 'title' | 'children'> {
  /** The line above the logos: "Trusted by teams at". It also names the list. */
  title: string;
  /** The logos: `Wordmark`s, images or inline SVG. Keep them one colour. */
  children: ReactNode[];
  /**
   * `grid` sets the logos out in rows. `marquee` runs them past on a loop,
   * for when there are more than fit; it is pausable, and still in kits
   * and for people who ask for no motion.
   */
  layout?: 'grid' | 'marquee';
}

/**
 * A quiet band of customer or partner logos. The logos are deliberately
 * subdued: they vouch for the page, they are not the page.
 */
export function LogoCloud({ title, children, layout = 'grid', className, padding = 'compact', ...rest }: LogoCloudProps) {
  const titleId = useId();
  return (
    <Section {...rest} padding={padding} aria-labelledby={titleId} className={cx('able-LogoCloud', className)} data-layout={layout}>
      <p id={titleId} className="able-LogoCloud-title">{title}</p>
      {layout === 'marquee' ? (
        <Marquee label={title} gap="4xl" speed={36}>
          {children.map((logo, index) => <span key={index} className="able-LogoCloud-logo">{logo}</span>)}
        </Marquee>
      ) : (
        <RevealGroup as="ul" aria-labelledby={titleId} from="fade" className="able-LogoCloud-list able-Cells" data-plain="">
          {children.map((logo, index) => <li key={index} className="able-LogoCloud-logo able-Cell">{logo}</li>)}
        </RevealGroup>
      )}
    </Section>
  );
}

export interface WordmarkProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  /** The company name. */
  children: string;
  /**
   * What stands before the name: an inline SVG, drawn in `currentColor` on a
   * square `viewBox`, or a simple geometric mark by name.
   */
  mark?: 'circle' | 'square' | 'diamond' | 'bars' | 'ring' | 'none' | ReactElement;
}

/** A logo set as a mark and a name, in one colour. Give `style` the lettering if the company has its own. */
export function Wordmark({ children, mark = 'none', className, ...rest }: WordmarkProps) {
  return (
    <span {...rest} className={cx('able-Wordmark', className)}>
      {typeof mark === 'string'
        ? mark !== 'none' && <i className="able-Wordmark-mark" data-mark={mark} aria-hidden="true" />
        : <i className="able-Wordmark-drawn" aria-hidden="true">{mark}</i>}
      {children}
    </span>
  );
}
