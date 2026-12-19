'use client';

import { useLayoutEffect, useRef, useState, type HTMLAttributes, type Ref } from 'react';
import { cx } from '../shared';
import { useMergedRef } from '../useMergedRef';

export interface TextMorphProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The text to show. When it changes, the part it shares with the last text slides to its new place and the rest cross-fades. */
  children: string;
  /**
   * Every other text this may show, such as `['Copied']` beside `Copy`. The
   * box is as wide as the widest of them from the start and never changes
   * size, so nothing outside it moves when the text changes.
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

/** Where two texts overlap: the run both contain, and what comes before and after it in each. */
export interface SharedRun {
  shared: string;
  /** In the old text. */
  before: string;
  after: string;
  /** In the new text. */
  head: string;
  tail: string;
}

/**
 * The longest run of whole characters both texts contain, anywhere:
 * "Verified" and "Not verified" share "erified", "Verifying…" and
 * "Verified" share "Verif". A run of one or two characters in the middle
 * is a coincidence, not the same word ("Save" and "Done" share an "e"), so
 * a middle run counts only from three characters; a shared start counts at
 * any length. Ties go to the run nearest the start of both.
 */
export function sharedRun(a: string, b: string): SharedRun {
  const left = graphemes(a);
  const right = graphemes(b);
  let best = { length: 0, i: 0, j: 0 };
  // Longest common substring, by dynamic programming over characters: these are a few words.
  let previous = new Array<number>(right.length + 1).fill(0);
  for (let i = 1; i <= left.length; i += 1) {
    const row = new Array<number>(right.length + 1).fill(0);
    for (let j = 1; j <= right.length; j += 1) {
      if (left[i - 1] !== right[j - 1]) continue;
      const length = previous[j - 1]! + 1;
      row[j] = length;
      const start = { i: i - length, j: j - length };
      if (length > best.length || (length === best.length && start.i + start.j < best.i + best.j)) best = { length, ...start };
    }
    previous = row;
  }
  const prefix = graphemes(sharedPrefix(a, b)).length;
  if (best.length < 3 || prefix >= best.length) best = { length: prefix, i: 0, j: 0 };
  const join = (list: string[], from: number, to?: number) => list.slice(from, to).join('');
  return {
    shared: join(left, best.i, best.i + best.length),
    before: join(left, 0, best.i),
    after: join(left, best.i + best.length),
    head: join(right, 0, best.j),
    tail: join(right, best.j + best.length),
  };
}

interface Parts extends SharedRun {
  text: string;
  /** True while the old text's parts are leaving. */
  leaving: boolean;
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

/** How wide a piece of text is in this line's font. */
function width(line: Element, text: string): number {
  if (!text) return 0;
  const probe = document.createElement('span');
  probe.textContent = text;
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;inset-inline-start:0';
  line.append(probe);
  const w = probe.getBoundingClientRect().width;
  probe.remove();
  return w;
}

/** Where the text starts, from the box's left edge, as drawn now (mid-slide included). */
function offset(text: Element, box: Element): number {
  return text.getBoundingClientRect().left - box.getBoundingClientRect().left;
}

/**
 * A short piece of text that morphs into the next: "Copy" becomes "Copied",
 * "Verify" becomes "Verifying…" and then "Verified". The box is as wide as
 * the widest text in `reserve` from the start and never changes size, and
 * the text is always centred in it. On a change, the characters the two
 * texts start with slide sideways from where they were centred to where
 * they are centred now, while the rest cross-fades. Nothing moves up or
 * down. Use it in a button whose label changes with its state (`Button`
 * does, with `labelTransition="morph"`), or anywhere a word changes in place.
 *
 * It runs in every kit, machine kits included, for about 360–520 ms. Under
 * reduced motion nothing slides: the old ending fades out and the new one
 * fades in. Assistive technology reads only the current text, once. The text
 * does not wrap: keep it to a few words.
 */
export function TextMorph({ children, reserve, className, ref, ...rest }: TextMorphProps) {
  const [parts, setParts] = useState<Parts>({ text: children, shared: '', before: '', after: '', head: '', tail: children, leaving: false, turn: 0 });
  // A new text: split it against the one on screen. Done while rendering, so the first frame is already split.
  let current = parts;
  if (children !== parts.text) {
    current = { text: children, ...sharedRun(parts.text, children), leaving: true, turn: parts.turn + 1 };
    setParts(current);
  }

  const root = useRef<HTMLSpanElement>(null);
  const merged = useMergedRef(root, ref);
  const line = useRef<HTMLSpanElement>(null);
  /** Where the text started last time it was drawn, so a change can slide from there. */
  const was = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = root.current;
    const text = line.current;
    if (!el || !text) return;
    const start = offset(text, el);
    const from = was.current;
    was.current = start;
    if (!parts.leaving) return;

    const finish = () => setParts((p) => (p.turn === parts.turn ? { ...p, leaving: false } : p));
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const easeOut = token(el, '--able-ease-out') || 'ease-out';
    /*
     * The morph is something a person asked for by choosing it, and it is
     * how they see that a label changed, so it runs in every kit, still
     * kits included. It is long enough to be seen as a slide (a kit's
     * short durations read as a jump over a few pixels). Under reduced
     * motion nothing slides: the old ending fades out, then the new one in.
     */
    const duration = reduced ? 240 : Math.min(Math.max(ms(token(el, '--able-duration-long')), 360), 520);
    const ease = token(el, '--able-ease-emphasis') || token(el, '--able-ease') || 'ease';
    /*
     * The shared run is what slides: from where it sat in the old text (the
     * old line's start plus the width of what came before it) to where it
     * sits now. Sideways only: a transform on the inline axis is paint, so
     * the baseline cannot move.
     */
    const shared = text.querySelector('.able-TextMorph-shared');
    const shift = reduced || from === null || !shared || !parts.shared
      ? 0
      : from + width(text, parts.before) - offset(shared, el);
    const leaving = [...text.querySelectorAll('.able-TextMorph-leaving')];
    const entering = [...text.querySelectorAll('.able-TextMorph-part')].filter((part) => part.textContent);
    // The old ending drops away at once and the new one follows almost straight after, well before the slide settles.
    const animations = [
      shift !== 0
        ? run(text, [{ transform: `translateX(${shift}px)` }, { transform: 'translateX(0)' }], { duration, easing: ease })
        : null,
      ...leaving.map((part) => run(part, [{ opacity: 1 }, { opacity: 0 }], { duration: duration * 0.3, easing: easeOut, fill: 'forwards' })),
      ...entering.map((part) => run(part, [{ opacity: 0 }, { opacity: 1 }], { duration: duration * 0.45, delay: duration * 0.12, easing: easeOut, fill: 'backwards' })),
    ].filter((a): a is Animation => a !== null);
    if (animations.length === 0) {
      finish();
      return;
    }
    let live = true;
    Promise.all(animations.map((a) => a.finished)).then(() => live && finish(), () => {});
    return () => {
      live = false;
      // Interrupted mid-slide: the next change starts from where the text is now, not from where it was heading.
      was.current = offset(text, el);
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
        {/*
          * The new text's own start, then what the old text had before the
          * shared run (no width, spilling back over the new start while it
          * fades), the shared run, what the old text had after it (no width,
          * spilling forward), and the new text's own end.
          */}
        <span ref={line} className="able-TextMorph-line">
          <span key={`in-head-${current.turn}`} className="able-TextMorph-part">{current.head}</span>
          {current.leaving && current.before && (
            <span key={`out-before-${current.turn}`} className="able-TextMorph-leaving" data-side="start">
              <span>{current.before}</span>
            </span>
          )}
          <span className="able-TextMorph-shared">{current.shared}</span>
          {current.leaving && current.after && (
            <span key={`out-after-${current.turn}`} className="able-TextMorph-leaving">{current.after}</span>
          )}
          <span key={`in-tail-${current.turn}`} className="able-TextMorph-part">{current.tail}</span>
        </span>
      </span>
      <span className="able-visually-hidden">{current.text}</span>
    </span>
  );
}
