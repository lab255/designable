import type { ComponentPropsWithRef } from 'react';
import { cx } from '../../react/shared';
import { scenes } from './scenes';

export type ArtworkKind = keyof typeof scenes;

export interface ArtworkProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  /**
   * What to draw. For an engineering product:
   * - `dashboard`: a production line at a glance, with navigation, figures, a chart and a list.
   * - `chart`: a scope trace of one move, against its limit.
   * - `code`: a program in an editor.
   * - `path`: a toolpath over a part, in plan.
   * - `rollout`: an update going out in stages.
   *
   * For a product people live with:
   * - `week`: a shared calendar across two homes.
   * - `digest`: the week ahead on one page.
   * - `phone`: today, on a phone. For a `DeviceFrame`.
   * - `handover`: one event and who has it, on a phone. For a `DeviceFrame`.
   *
   * And for a ground with no subject:
   * - `field`: a drafting sheet in technical kits, cut-paper hills in friendly ones.
   */
  kind: ArtworkKind;
  /** Fill the parent instead of keeping its own proportions: for a frame with a `ratio`. */
  fill?: boolean;
}

/**
 * A placeholder product shot, drawn entirely from the kit's tokens: no
 * bitmap, so it is always in the right colours, shape and scheme, and it
 * lays itself out again for a small frame instead of shrinking. The words in
 * it are sample content, in English. Put a real product shot in its place
 * when there is one. It is decoration: name the frame around it instead.
 */
export function Artwork({ kind, fill, className, ...rest }: ArtworkProps) {
  return (
    <div aria-hidden="true" {...rest} className={cx('able-Artwork', className)} data-kind={kind} data-fill={fill || undefined}>
      <div className="able-Artwork-canvas">{scenes[kind]}</div>
    </div>
  );
}
