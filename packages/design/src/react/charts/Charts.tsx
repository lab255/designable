'use client';

import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { StableLabel } from '../layout/StableLabel';
import { useId, useRef, useState, type ComponentPropsWithRef, type CSSProperties } from 'react';
import { Button as Point, useLocale } from 'react-aria-components';
import { Button } from '../button/Button';
import { Stack, Inline } from '../layout/Layout';
import { Heading } from '../text/Text';
import { Tooltip, TooltipTrigger } from '../tooltip/Tooltip';
import { cx } from '../shared';
export interface ChartSeries {
  name: string;
  values: readonly number[];
}
export interface ChartProps extends ComponentPropsWithRef<'figure'> {
  strings?: Strings<'charts'>;
  title: string;
  labels: readonly string[];
  series: readonly ChartSeries[];
  unit?: string;
  /** Formats the complete value, replacing the unit suffix. Pass an Intl.NumberFormat instance’s .format method. */
  formatValue?: (value: number) => string;
}
export interface DonutChartProps extends Omit<ChartProps, 'series'> {
  values: readonly number[];
}
type Kind = 'bar' | 'line' | 'area' | 'donut';
const symbols = ['●', '■', '▲', '◆', '✚', '✳'];
// Bar patterns share their angle with the key and stay inside the SVG rectangle.
const hatchAngles = [0, 45, -45, 90, 0, 25];
const ink = (i: number) => 'var(--able-color-chart-' + (i + 1) + ')';
/** Compare categories across up to six series. Provide one finite value per label. */
export function BarChart(props: ChartProps) {
  return <Chart {...props} kind="bar" />;
}
/** Compare trends. Arrows move between readings and Home and End jump to the limits. */
export function LineChart(props: ChartProps) {
  return <Chart {...props} kind="line" />;
}
/** A zero-based trend with translucent areas and distinct point shapes. */
export function AreaChart(props: ChartProps) {
  return <Chart {...props} kind="area" />;
}
/** Parts of a whole, up to six non-negative slices. The numbered key follows clockwise order. */
export function DonutChart({ values, ...props }: DonutChartProps) {
  const m = useMessages('charts', props.strings);
  return <Chart {...props} kind="donut" series={[{ name: m.amount, values }]} />;
}
function seriesMark(kind: Kind, j: number) {
  if (kind !== 'bar')
    return (
      <span aria-hidden style={{ color: ink(j) }}>
        {symbols[j]}
      </span>
    );
  return (
    <span
      aria-hidden
      className="able-Chart-swatch"
      style={{
        backgroundColor: ink(j),
        backgroundImage: j
          ? 'repeating-linear-gradient(' +
            hatchAngles[j] +
            'deg,transparent 0 3px,var(--able-_stripe,var(--able-color-group-background)) 3px 4px)'
          : undefined,
      }}
    />
  );
}

export interface ChartGridProps
  extends
    Pick<ChartProps, 'labels' | 'unit' | 'formatValue' | 'strings'>,
    Omit<ComponentPropsWithRef<'div'>, 'children' | 'align'> {
  kind?: Exclude<Kind, 'donut'>;
  align?: 'axes' | 'sticky';
  seriesNames: readonly string[];
  /** Each panel has one values array per series, in legend order. */
  charts: readonly { title: string; values: readonly (readonly number[])[] }[];
}
/** Small multiples on common categories. Axes share a zero-inclusive domain. Sticky keeps the
 * legend and category key visible while each panel scales to its own range. */
export function ChartGrid({
  labels,
  charts,
  seriesNames,
  align = 'axes',
  kind = 'line',
  className,
  formatValue,
  unit,
  strings,
  ...rest
}: ChartGridProps) {
  const panels = charts.map(({ title, values }) => ({
    title,
    series: seriesNames.map((name, i) => ({ name, values: values[i] ?? [] })),
  }));
  const values = panels.flatMap((p) => p.series.flatMap((s) => s.values)).filter(Number.isFinite);
  const domain = align === 'axes' ? extent(values) : undefined;
  const { locale } = useLocale();
  const format = formatter(locale, formatValue, unit);
  const width = values.reduce((n, v) => Math.max(n, format(v).length), 0);
  return (
    <div {...rest} className={cx('able-ChartGrid', className)} data-align={align}>
      <div className="able-ChartGrid-key">
        <Inline>
          {seriesNames.map((name, i) => (
            <Inline key={name} gap="xs">
              {seriesMark(kind, i)}
              {name}
            </Inline>
          ))}
        </Inline>
        {align === 'sticky' && <span>{labels.join(' · ')}</span>}
      </div>
      <div className="able-ChartGrid-panels">
        {panels.map((panel) => (
          <Chart
            key={panel.title}
            {...panel}
            strings={strings}
            kind={kind}
            labels={labels}
            formatValue={format}
            domain={domain}
            sharedWidth={width}
          />
        ))}
      </div>
    </div>
  );
}
/**
 * Scrolling closes a tooltip. When the next point is out of view, scroll to it
 * first and focus it once that scroll has been reported, two frames at most.
 */
function focusPoint(point?: HTMLElement) {
  if (!point) return;
  const { x, y } = point.getBoundingClientRect();
  point.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  const now = point.getBoundingClientRect();
  if (now.x === x && now.y === y) point.focus({ preventScroll: true });
  else requestAnimationFrame(() => requestAnimationFrame(() => point.focus({ preventScroll: true })));
}
function formatter(locale: string, format?: ChartProps['formatValue'], unit?: string) {
  return (
    format ??
    ((v: number) => v.toLocaleString(locale, { maximumSignificantDigits: 15 }) + (unit ? ' ' + unit : ''))
  );
}
function extent(values: readonly number[]) {
  const low = values.reduce((a, b) => Math.min(a, b), 0);
  const high = values.reduce((a, b) => Math.max(a, b), 0) || (low ? 0 : 1);
  return { low, high };
}
function Chart({
  domain,
  sharedWidth,
  kind,
  labels,
  series,
  title,
  unit = '',
  formatValue,
  className,
  strings,
  ...rest
}: ChartProps & { kind: Kind; domain?: ReturnType<typeof extent>; sharedWidth?: number }) {
  const m = useMessages('charts', strings);
  const [active, setActive] = useState(0);
  const [show, toggle] = useState(false);
  const refs = useRef(new Map<number, HTMLButtonElement>());
  const id = useId();
  const ring = kind === 'donut';
  const count = labels.length * series.length;
  const values = series.flatMap((s) => s.values);
  const total = values.reduce((a, b) => a + b, 0);
  const valid =
    count > 0 &&
    series.length <= 6 &&
    series.every((s) => s.values.length === labels.length) &&
    values.every(Number.isFinite) &&
    (!ring || (labels.length <= 6 && total > 0 && values.every((v) => v >= 0)));
  const { locale } = useLocale();
  const format = formatter(locale, formatValue, unit);
  const mark = (index: number) => seriesMark(kind, index);
  const formatted = valid ? series.map((s) => s.values.map((v) => format(v))) : [];
  const longest = sharedWidth ?? formatted.reduce((n, row) => row.reduce((m, v) => Math.max(m, v.length), n), 0);
  const labelBars =
    sharedWidth == null && kind === 'bar' && series.length === 1 && longest <= 4 && values.every((v) => v >= 0);
  const { low, high } = domain ?? extent(values);
  const y = (v: number) => (labelBars ? 98 : 90) - (80 * (v - low)) / (high - low);
  const x = (i: number, j: number) =>
    ((i + (kind === 'bar' ? (j + 0.5) / series.length : 0.5)) * 100) / labels.length;
  // A reading opens over the plot, not over the title: below a high point,
  // above a low one. Below a bar are the labels, so a high bar's goes beside it.
  const beside = (v: number) => (ring || v < (low + high) / 2 ? 'top' : kind === 'bar' ? 'end' : 'bottom');
  function point(i: number, j: number, style?: CSSProperties) {
    const index = j * labels.length + i;
    const value = formatted[j]![i]!;
    const name = [labels[i], ring ? null : series[j]!.name, value].filter(Boolean).join(', ');
    return (
      <TooltipTrigger key={index} delay={0}>
        <Point
          className="able-Chart-point"
          style={style}
          aria-label={ring ? undefined : name}
          ref={(node) => {
            if (node) refs.current.set(index, node);
            else refs.current.delete(index);
          }}
          excludeFromTabOrder={Math.min(active, count - 1) !== index}
          onFocus={() => setActive(index)}
          onKeyDown={(e) => {
            let next = index;
            switch (e.key) {
              case 'ArrowLeft':
                next--;
                break;
              case 'ArrowRight':
                next++;
                break;
              case 'ArrowUp':
                next -= ring ? 1 : labels.length;
                break;
              case 'ArrowDown':
                next += ring ? 1 : labels.length;
                break;
              case 'Home':
                next = 0;
                break;
              case 'End':
                next = count - 1;
                break;
              default:
                e.continuePropagation();
                return;
            }
            e.preventDefault();
            focusPoint(refs.current.get((next + count) % count));
          }}
        >
          {ring ? (
            <>
              <span aria-hidden style={{ color: ink(i) }}>
                {symbols[i]}
              </span>
              {i + 1}. {labels[i]} <strong>{value}</strong>
            </>
          ) : kind === 'bar' ? null : (
            <span style={{ color: ink(j) }}>{symbols[j]}</span>
          )}
        </Point>
        <Tooltip className="able-Chart-tip" placement={beside(series[j]!.values[i]!)}>
          <span className="able-Chart-key">{labels[i]}</span>
          {series.map((s, k) => (
            <span className="able-Chart-reading" key={s.name} data-current={j === k || undefined}>
              <span className="able-Chart-chip" aria-hidden>
                {mark(ring ? i : k)}
              </span>
              <span>{ring ? m.share(i + 1) : s.name}</span>
              <span>{formatted[k]![i]}</span>
            </span>
          ))}
        </Tooltip>
      </TooltipTrigger>
    );
  }
  let start = 0;
  return (
    <figure {...rest} className={cx('able-Chart', className)} data-kind={kind} aria-labelledby={id}>
      <figcaption id={id}>
        <Heading role="title3">{title}</Heading>
      </figcaption>
      {!valid ? (
        <div role="status">{m.empty}</div>
      ) : (
        <>
          {ring ? (
            <Inline justify="center" gap="xl">
              <svg aria-hidden="true" viewBox="0 0 120 120" className="able-Chart-ring">
                {values.map((value, i) => {
                  const length = (value / total) * 100;
                  const gap = length === 100 ? 0 : Math.min(0.65, length * 0.1);
                  const from = start;
                  start += length;
                  const angle = ((from + length / 2) * Math.PI) / 50;
                  return (
                    <g key={i}>
                      <circle
                        cx="60"
                        cy="60"
                        r="44"
                        pathLength="100"
                        fill="none"
                        stroke={ink(i)}
                        strokeWidth="26"
                        strokeDasharray={length - gap + ' ' + (100 - length + gap)}
                        strokeDashoffset={-from - gap / 2}
                        transform="rotate(-90 60 60)"
                      />
                      {length > 6 && (
                        <g
                          transform={
                            'translate(' + (60 + 44 * Math.sin(angle)) + ' ' + (60 - 44 * Math.cos(angle)) + ')'
                          }
                        >
                          <circle r="9" fill="var(--able-color-group-background)" />
                          <text textAnchor="middle" dominantBaseline="central">
                            {i + 1}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
              <Stack gap="xs">{labels.map((_, i) => point(i, 0))}</Stack>
            </Inline>
          ) : (
            <>
              {sharedWidth == null && (
                <Inline>
                  {series.map((s, j) => (
                    <Inline key={s.name} gap="xs">
                      {mark(j)}
                      {s.name}
                    </Inline>
                  ))}
                </Inline>
              )}
              <div role="region" aria-label={m.plot(title, kind)} tabIndex={0} className="able-Chart-scroll">
                <div
                  style={{
                    minInlineSize:
                      labelBars && labels.every((l) => l.length <= 3)
                        ? 'max(' + labels.length * 2.6 + 'rem, ' + labels.length + ' * var(--able-hit-target))'
                        : sharedWidth != null && labels.every((l) => l.length <= 4)
                          ? 'max(' +
                            labels.length * (longest + 3) +
                            'ch, ' +
                            labels.length * (kind === 'bar' ? series.length : 1) +
                            ' * var(--able-hit-target))'
                          : 'max(' +
                            labels.length * Math.max(5, series.length * 3.5) +
                            'rem, ' +
                            labels.length * (longest + (series.length > 1 ? 4 : 2)) +
                            'ch)',
                  }}
                >
                  <div className="able-Chart-plot">
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      {kind === 'bar' && (
                        <defs>
                          {series.map(
                            (s, j) =>
                              j > 0 && (
                                <pattern
                                  key={s.name}
                                  id={id + '-hatch-' + j}
                                  width="1.6"
                                  height="1.6"
                                  patternUnits="userSpaceOnUse"
                                  patternTransform={'rotate(' + hatchAngles[j] + ')'}
                                >
                                  <rect width="1.6" height="1.6" fill={ink(j)} />
                                  <path
                                    d="M0 0H1.6"
                                    stroke="var(--able-color-group-background)"
                                    strokeWidth=".45"
                                  />
                                </pattern>
                              ),
                          )}
                        </defs>
                      )}
                      {[high, (high + low) / 2, 0, low].map((v, k) => (
                        <path
                          key={k}
                          d={'M0 ' + y(v) + 'h100'}
                          stroke="var(--able-color-border)"
                          vectorEffect="non-scaling-stroke"
                        />
                      ))}
                      {series.map((s, j) => {
                        const line = s.values.map((v, i) => x(i, j) + ' ' + y(v)).join(' L');
                        return (
                          <g key={s.name} fill={ink(j)}>
                            {kind === 'bar' ? (
                              s.values.map((v, i) => {
                                const w = 66 / count;
                                return (
                                  <rect
                                    key={i}
                                    fill={j ? 'url(#' + id + '-hatch-' + j + ')' : ink(j)}
                                    x={x(i, j) - w / 2}
                                    width={w}
                                    y={Math.min(y(0), y(v))}
                                    height={Math.abs(y(0) - y(v))}
                                  />
                                );
                              })
                            ) : (
                              <>
                                {kind === 'area' && (
                                  <path
                                    opacity=".15"
                                    d={
                                      'M' +
                                      line +
                                      ' L' +
                                      x(labels.length - 1, j) +
                                      ' ' +
                                      y(0) +
                                      ' L' +
                                      x(0, j) +
                                      ' ' +
                                      y(0) +
                                      'Z'
                                    }
                                  />
                                )}
                                <path
                                  d={'M' + line}
                                  stroke={ink(j)}
                                  strokeWidth="2"
                                  fill="none"
                                  vectorEffect="non-scaling-stroke"
                                />
                              </>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                    {labelBars &&
                      series[0]!.values.map((v, i) => (
                        <strong
                          key={i}
                          aria-hidden
                          className="able-Chart-value"
                          style={{ insetInlineStart: x(i, 0) + '%', insetBlockStart: y(v) + '%' }}
                        >
                          {formatted[0]![i]}
                        </strong>
                      ))}
                    {series.map((s, j) =>
                      s.values.map((v, i) =>
                        point(
                          i,
                          j,
                          kind === 'bar'
                            ? {
                                insetInlineStart: x(i, j) + '%',
                                insetBlockStart: (y(v) + y(0)) / 2 + '%',
                                inlineSize: 66 / count + '%',
                                blockSize: Math.abs(y(0) - y(v)) + '%',
                              }
                            : { insetInlineStart: x(i, j) + '%', insetBlockStart: y(v) + '%' },
                        ),
                      ),
                    )}
                  </div>
                  <div className="able-Chart-axis">
                    {labels.map((label, i) => (
                      <Stack gap="xs" key={i}>
                        {label}
                        {!labelBars &&
                          series.map((s, j) => (
                            <strong key={s.name}>
                              {series.length > 1 && mark(j)}
                              {formatted[j]![i]}
                            </strong>
                          ))}
                      </Stack>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
          <Button size="small" variant="ghost" aria-expanded={show} onPress={() => toggle(!show)}>
            <StableLabel alternate={show ? m.showTable : m.hideTable}>
              {show ? m.hideTable : m.showTable}
            </StableLabel>
          </Button>
          {show && (
            <div role="region" className="able-Chart-scroll" tabIndex={0} aria-label={m.data(title)}>
              <table aria-label={title}>
                <thead>
                  <tr>
                    <th scope="col">{m.category}</th>
                    {series.map((s) => (
                      <th scope="col" key={s.name}>
                        {s.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {labels.map((label, i) => (
                    <tr key={i}>
                      <th scope="row">{label}</th>
                      {series.map((s, j) => (
                        <td key={s.name}>{formatted[j]![i]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </figure>
  );
}
