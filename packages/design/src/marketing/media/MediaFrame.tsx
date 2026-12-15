import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../../react/shared';
import { vars } from '../shared';

export interface MediaFrameProps extends ComponentPropsWithRef<'div'> {
  /**
   * What surrounds the picture.
   * - `none`: just the frame.
   * - `window`: an application window's title bar.
   * - `browser`: a title bar with an address field.
   */
  chrome?: 'none' | 'window' | 'browser';
  /** The window title, or the address shown in a browser bar. */
  title?: string;
  /** The picture's aspect ratio, as CSS: `"16 / 10"`. Leave it out to let the content decide. */
  ratio?: string;
  /**
   * How far it stands off the page. Shadows exist only in kits with depth;
   * a flat kit draws the same frame with a line.
   */
  elevation?: 'flat' | 'raised' | 'floating';
  /**
   * A text alternative. When given, the frame is announced as one image
   * with this name: do that for illustrations. Leave it out when the
   * content inside speaks for itself.
   */
  label?: string;
  children?: ReactNode;
}

/**
 * A frame for a product shot: an image, a video, or a live composition.
 * It takes the kit's shape and separation, so the same shot sits in a
 * square, ruled frame on a technical site and a soft, lifted one on a
 * friendly site.
 */
export function MediaFrame({ chrome = 'none', title, ratio, elevation = 'raised', label, className, style, children, ...rest }: MediaFrameProps) {
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      {...rest}
      className={cx('able-MediaFrame', className)}
      data-chrome={chrome}
      data-elevation={elevation}
      style={vars(style, { '--able-_ratio': ratio })}
    >
      {chrome !== 'none' && (
        <div className="able-MediaFrame-bar" aria-hidden="true">
          <span className="able-MediaFrame-dots"><i /><i /><i /></span>
          {title != null && <span className="able-MediaFrame-title">{title}</span>}
        </div>
      )}
      <div className="able-MediaFrame-body">{children}</div>
    </div>
  );
}

export interface DeviceFrameProps extends ComponentPropsWithRef<'div'> {
  /** Sets the proportions and the bezel. */
  device?: 'phone' | 'tablet';
  /** A text alternative: the device is then announced as one image with this name. */
  label?: string;
  children?: ReactNode;
}

/**
 * A phone or tablet drawn from tokens, to hold a screen: a solid body, with
 * the kit's corners, and its shadow where the kit has depth. A phone's
 * camera housing hangs from the edge of a square screen and floats inside a
 * rounded one. Both follow the kit's `radius` and `corners`.
 */
export function DeviceFrame({ device = 'phone', label, className, children, ...rest }: DeviceFrameProps) {
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      {...rest}
      className={cx('able-DeviceFrame', className)}
      data-device={device}
    >
      <div className="able-DeviceFrame-screen">{children}</div>
    </div>
  );
}
