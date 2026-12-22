'use client';

import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import type { TextureKind } from '../../kit/kit';
import { Texture } from '../../react/texture/Texture';
import { Container } from '../../react/layout/Layout';
import { cx } from '../../react/shared';
import { Heading, Text } from '../../react/text/Text';
import { Parallax } from '../parallax/Parallax';
import { Reveal } from '../reveal/Reveal';
import { PinnedScene, ScrollZoom } from '../scene/Scene';
import { TextReveal } from '../text-reveal/TextReveal';
import { vars } from '../shared';

export interface HeroProps extends Omit<ComponentPropsWithRef<'section'>, 'title'> {
  /**
   * - `centered`: everything on the centre line, the picture beneath.
   * - `split`: words on one side, the picture on the other; stacks when narrow.
   * - `zoom`: the section pins and the picture, oversized at first, settles
   *   into place as you scroll.
   */
  layout?: 'centered' | 'split' | 'zoom';
  /** Fade a local texture from the top, or use false to cover the page texture.
   * Technical heroes use their twelve-column backdrop for grid. */
  texture?: boolean | TextureKind;
  /** A short label above the title. */
  overline?: ReactNode;
  /**
   * The page's headline. Pass an array to set the line breaks: each line
   * then rises into place in turn as the page opens.
   */
  title: string | readonly string[];
  /** One or two sentences under the headline. */
  lead?: ReactNode;
  /** The call to action, and at most one quieter alternative. */
  actions?: ReactNode;
  /** Small print under the actions: "No card needed." */
  note?: ReactNode;
  /** The product shot: a `MediaFrame`, a `DeviceFrame`, an image. */
  media?: ReactNode;
  /** The picture's width over its height. Only the `zoom` layout needs it, to fit the picture to the viewport. */
  mediaRatio?: number;
  /** The headline's level in the outline. A page has one level 1. */
  level?: 1 | 2;
}

/**
 * The opening of a page: one headline, one sentence, one action, one
 * picture. Its parts arrive in order as the page first paints, from CSS
 * alone, so nothing waits for JavaScript and nothing shifts.
 *
 * Behind it, a technical kit draws its grid and a friendly kit a wash of
 * the accent. Both are quiet, and both are absent from forced-colours mode.
 */
export function Hero({ layout = 'centered', texture, overline, title, lead, actions, note, media, mediaRatio = 1.6, level = 1, className, style, ...rest }: HeroProps) {
  const titleId = useId();
  const copy = (
    <div className="able-Hero-copy">
      {overline != null && (
        <Reveal as="p" when="load" className="able-Hero-overline">{overline}</Reveal>
      )}
      <Heading id={titleId} level={level} role="display1" className="able-Hero-title">
        <TextReveal when="load">{typeof title === 'string' ? [title] : title}</TextReveal>
      </Heading>
      {lead != null && (
        <Reveal when="load" delay={2}><Text role="lead" tone="secondary" className="able-Hero-lead">{lead}</Text></Reveal>
      )}
      {actions != null && <Reveal when="load" delay={3} className="able-Hero-actions">{actions}</Reveal>}
      {note != null && (
        <Reveal when="load" delay={4}><Text as="p" role="footnote" tone="secondary" className="able-Hero-note">{note}</Text></Reveal>
      )}
    </div>
  );
  const backdrop = (
    <div className="able-Hero-backdrop" aria-hidden="true">
      {texture && <Texture kind={texture === true ? undefined : texture} fade="top" />}
      <i className="able-Hero-wash" />
      <span className="able-Hero-grid"><i /></span>
    </div>
  );
  const shared = {
    ...rest,
    'aria-labelledby': titleId,
    className: cx('able-Section', 'able-Hero', className),
    'data-layout': layout,
    'data-texture': texture,
    'data-padding': 'regular',
    'data-width': layout === 'split' ? 'regular' : 'wide',
  };

  if (layout === 'zoom') {
    return (
      <PinnedScene {...shared} length={1} centered={false} style={vars(style, { '--able-_ratio': mediaRatio })}>
        {backdrop}
        <Container width="wide" className="able-Hero-inner">
          {copy}
          {media != null && (
            <div className="able-Hero-stage">
              <Reveal when="load" delay={4} from="fade" className="able-Hero-fit">
                <ScrollZoom from={1.3} end={0.9} origin="50% 0%" className="able-Hero-media">{media}</ScrollZoom>
              </Reveal>
            </div>
          )}
        </Container>
      </PinnedScene>
    );
  }

  return (
    <section {...shared} style={style}>
      {backdrop}
      <Container width={layout === 'split' ? 'regular' : 'wide'} className="able-Hero-inner">
        {copy}
        {media != null && (
          <Reveal when="load" delay={4} className="able-Hero-stage">
            {/* The picture drifts a little as the hero leaves: it sits behind the page. */}
            <Parallax range="exit" depth={layout === 'split' ? 0.06 : 0.1} className="able-Hero-media">{media}</Parallax>
          </Reveal>
        )}
      </Container>
    </section>
  );
}
