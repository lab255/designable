/**
 * Simple column filters. Each column has at most one, and a row shows when it
 * passes every column's filter. The shapes are plain data, so they persist in
 * a saved view or a URL.
 *
 * An advanced builder (several conditions per column, "any of" groups) can be
 * added later as another shape of `DataGridFilter`: `matchesFilter` is the one
 * place a value is tested, and the header menu only edits the simple shapes.
 */
export type DataGridFilter =
  /** Text contains, ignoring case. */
  | string
  /** One of these values exactly. */
  | { values: readonly string[] }
  /** A number within an inclusive range. Either end may be open. */
  | { min?: number; max?: number }
  /** An ISO 8601 date (`YYYY-MM-DD`) within an inclusive range. Either end may be open. */
  | { from?: string; to?: string };

/** The simple filter a column offers in its header menu. `false` offers none. */
export type DataColumnFilter = 'text' | 'values' | 'number' | 'date' | false;

/** Whether a filter narrows anything. An empty text or range is no filter at all. */
export function isFilterActive(filter: DataGridFilter | undefined): filter is DataGridFilter {
  if (filter == null) return false;
  if (typeof filter === 'string') return filter.trim() !== '';
  if ('values' in filter) return filter.values.length > 0;
  if ('min' in filter || 'max' in filter) {
    const { min, max } = filter as { min?: number; max?: number };
    return Number.isFinite(min) || Number.isFinite(max);
  }
  const { from, to } = filter as { from?: string; to?: string };
  return !!from || !!to;
}

/** Test one cell value against one filter. */
export function matchesFilter(value: string | number, filter: DataGridFilter): boolean {
  if (typeof filter === 'string') return String(value).toLowerCase().includes(filter.trim().toLowerCase());
  if ('values' in filter) return filter.values.includes(String(value));
  if ('min' in filter || 'max' in filter) {
    const { min, max } = filter as { min?: number; max?: number };
    const n = typeof value === 'number' ? value : Number.parseFloat(String(value));
    if (!Number.isFinite(n)) return false;
    return !(Number.isFinite(min) && n < min!) && !(Number.isFinite(max) && n > max!);
  }
  const { from, to } = filter as { from?: string; to?: string };
  // ISO dates compare as text. A date-time keeps its date part.
  const day = String(value).slice(0, 10);
  return !(from && day < from) && !(to && day > to);
}
