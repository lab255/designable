'use client';

import { useLayoutEffect, useRef, useState, type HTMLAttributes, type Ref } from 'react';
import { cx } from '../shared';
import { useMergedRef } from '../useMergedRef';

export interface TextMorphProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The text to show. When it changes, the part it shares with the last text stays put and the rest morphs. */
  children: string;
  /**
   * Every other text this may show, such as `['Copied']` beside `Copy`. The
   * box is as wide as the widest of them from the start, so nothing outside
   * it moves when the text changes.
   */
  reserve?: readonly string[];
  ref?: Ref<HTMLSpanElement>;
}

const graphemes = (() => {
  const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;
  return (text: string): string[] => (segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text));
})();

/** The longest run of whole characters both texts start with. */
export function sharedPrefix(a: string, b: string): string {
  const left = graphemes(a);
  const right = graphemes(b);
  let i = 0;
  while (i < left.length && i < right.length && left[i] === right[i]) i += 1;
  return left.slice(0, i).join('');
}

interface Parts {
  text: string;
  prefix: string;
  tail: string;
  /** The tail that is leaving, while it leaves. */
  leaving: string | null;
  /** Counts changes, so each one animates once. */
  turn: number;
}

function token(el: Element, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

function ms(value: string): number {
  const n = Number.parseFloat(value);
  if (Number.isNaN(n)) return 0;
  return value.endsWith('ms') ? n : value.endsWith('s') ? n * 1000 : n;
}

/** Starts a Web Animation, falling back to a plain curve if the kit's easing is one this browser cannot run. */
function run(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation | null {
  if (typeof el.animate !== 'function') return null;
  try {
    return el.animate(keyframes, options);
  } catch {
    return el.animate(keyframes, { ...options, easing: 'ease' });
  }
}

/**
 * A short piece of text that morphs into the next: "Copy" becomes "Copied",
 * "Verify" becomes "Verifying…" and then "Verified". The characters the two
 * texts start with stay perfectly still; the rest cross-fades while its
 * width slides on the inline axis. The box is as wide as the widest text in
 * `reserve` from the start, and the text sits at its start edge, so nothing
 * around it moves. Use it in a button whose label changes with its state
 * (`Button` does, with `labelTransition="morph"`), or anywhere a word
 * changes in place.
 *
 * Assistive technology reads only the current text, once. Under reduced
 * motion, and in a still kit, the text is simply replaced. The text does not
 * wrap: keep it to a few words.
 */
export function TextMorph({ children, reserve, className, ref, ...rest }: TextMorphProps) {
  const [parts, setParts] = useState<Parts>({ text: children, prefix: '', tail: children, leaving: null, turn: 0 });
  // A new text: split it against the one on screen. Done while rendering, so the first frame is already split.
  let current = parts;
  if (children !== parts.text) {
    const prefix = sharedPrefix(parts.text, children);
    current = {
      text: children,
      prefix,
      tail: children.slice(prefix.length),
      leaving: parts.text.slice(prefix.length),
      turn: parts.turn + 1,
    };
    setParts(current);
  }

  const root = useRef<HTMLSpanElement>(null);
  const merged = useMergedRef(root, ref);
  const track = useRef<HTMLSpanElement>(null);
  const entering = useRef<HTMLSpanElement>(null);
  const leaving = useRef<HTMLSpanElement>(null);
  const width = useRef(0);

  useLayoutEffect(() => {
    const el = root.current;
    const box = track.current;
    const next = entering.current;
    if (!el || !box || !next) return;
    const to = next.getBoundingClientRect().width;
    const from = leaving.current ? leaving.current.getBoundingClientRect().width : width.current;
    width.current = to;
    if (parts.leaving === null) return;

    const finish = () => setParts((p) => (p.turn === parts.turn ? { ...p, leaving: null } : p));
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const still = Number.parseFloat(token(el, '--able-expression')) === 0;
    const short = ms(token(el, '--able-duration-short'));
    const medium = ms(token(el, '--able-duration-medium'));
    if (reduced || still || medium < 1) {
      finish();
      return;
    }
    const ease = token(el, '--able-ease') || 'ease';
    const easeIn = token(el, '--able-ease-in') || 'ease-in';
    const easeOut = token(el, '--able-ease-out') || 'ease-out';
    const animations = [
      run(box, [{ inlineSize: `${from}px` }, { inlineSize: `${to}px` }], { duration: medium, easing: ease }),
      run(next, [{ opacity: 0 }, { opacity: 1 }], { duration: medium, delay: short * 0.5, easing: easeOut, fill: 'backwards' }),
      leaving.current
        ? run(leaving.current, [{ opacity: 1 }, { opacity: 0 }], { duration: short, easing: easeIn, fill: 'forwards' })
        : null,
    ].filter((a): a is Animation => a !== null);
    let live = true;
    Promise.all(animations.map((a) => a.finished)).then(() => live && finish(), () => {});
    return () => {
      live = false;
      for (const a of animations) a.cancel();
    };
  }, [parts.turn, parts.leaving]);

  const sizes = [current.text, ...(reserve ?? [])].filter((text, i, all) => all.indexOf(text) === i);

  return (
    <span {...rest} ref={merged} className={cx('able-TextMorph', className)}>
      {sizes.map((text) => (
        <span key={text} className="able-TextMorph-size" aria-hidden="true">{text}</span>
      ))}
      <span className="able-TextMorph-text" aria-hidden="true">
        {current.prefix}
        <span ref={track} className="able-TextMorph-tail" data-moving={current.leaving !== null || undefined}>
          {current.leaving !== null && (
            <span key={`out-${current.turn}`} ref={leaving} className="able-TextMorph-part">{current.leaving}</span>
          )}
          <span key={`in-${current.turn}`} ref={entering} className="able-TextMorph-part">{current.tail}</span>
        </span>
      </span>
      <span className="able-visually-hidden">{current.text}</span>
    </span>
  );
}
