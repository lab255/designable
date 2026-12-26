import type { SpinnerStyle } from '../../kit/kit';

export type { SpinnerStyle };

/**
 * How far the bars of the `slashes` spinner lean forward from vertical, in
 * degrees: the lean of the `/` in Able's own typeface, measured from its
 * regular text cut. The typeface leans within half a degree of it at every
 * weight and optical size.
 */
export const SLASH_LEAN_DEG = 15.8;

const round = (n: number) => Math.round(n * 1000) / 1000;

/** The eight dots, brightest first, the rest trailing anticlockwise behind it. */
const DOTS = [0, 1, 2, 3, 4, 5, 6, 7];

/** The three bars of `///` in a 24 grid: parallel edges, leaning forward by SLASH_LEAN_DEG. */
function slashPoints(scale: number) {
  const height = 14;
  const width = 3.2;
  const pitch = 5.6;
  const lean = height * Math.tan((SLASH_LEAN_DEG * Math.PI) / 180);
  const top = (24 - height) / 2;
  const start = (24 - (2 * pitch + width + lean)) / 2;
  return [0, 1, 2].map((i) => {
    const x = start + i * pitch;
    const corners = [
      [x, top + height],
      [x + width, top + height],
      [x + width + lean, top],
      [x + lean, top],
    ];
    return corners.map(([px, py]) => `${round(px! * scale)},${round(py! * scale)}`).join(' ');
  });
}

/**
 * The `dots` and `slashes` drawings, for an SVG whose view box is `size`
 * square. The `ring` is each host's own arc. CSS shows whichever drawing the
 * nearest `data-spinner` (the instance) or `data-able-spinner` (the kit)
 * asks for. Decorative.
 */
export function SpinnerShapes({ size }: { size: number }) {
  const scale = size / 24;
  const c = size / 2;
  const dot = 1.6 * scale;
  const orbit = 8.5 * scale;
  return (
    <>
      <g className="able-SpinnerShapes-dots">
        {/* Each mark is a round dot in a friendly kit and a short radial tick in a technical one; CSS shows one. */}
        {DOTS.map((step) => (
          <g key={step} className="able-SpinnerShapes-dot" transform={`rotate(${step * -45} ${c} ${c})`}>
            <circle className="able-SpinnerShapes-round" cx={c} cy={round(c - orbit)} r={round(dot)} />
            <rect className="able-SpinnerShapes-tick" x={round(c - 0.7 * dot)} y={round(c - orbit - 1.4 * dot)}
              width={round(1.4 * dot)} height={round(2.8 * dot)} />
          </g>
        ))}
      </g>
      <g className="able-SpinnerShapes-slashes">
        {slashPoints(scale).map((points, i) => <polygon key={i} className="able-SpinnerShapes-slash" points={points} />)}
      </g>
    </>
  );
}
