import { useMemo } from 'react';
import { DataGrid, EmptyState, Icon, Link, SearchField, SplitPane, Text, Tree, type DataColumn, type TreeNode } from '@able.online/design/react';
import { PageHeader, Screen, RegionError, useTitle } from '../ui/Screen';
import { TableSkeleton, useMedia } from '../ui/bits';
import { setQuery, useRoute } from '../app/router';
import { all, useData } from '../app/store';
import { number, plural } from '../data/format';
import { productStatus } from '../data/labels';
import { WAREHOUSES } from '../data/seed';
import type { Product } from '../data/types';

interface Bin extends Product { place: string }
/** Where a product lives, worked out from its code so it never moves between visits. */
function placeOf(p: Product): string {
  const n = Number(p.id.replace(/\D/g, '')) || 0;
  return `${WAREHOUSES[n % 3]}/${p.category}/Bay ${String((n % 5) + 1).padStart(2, '0')}`;
}

export function StockPage() {
  useTitle('Stock');
  const version = useData();
  const { query } = useRoute();
  const narrow = useMedia('(max-width: 799px)');
  const bins = useMemo<Bin[]>(() => all('products').filter((p) => p.status !== 'discontinued').map((p) => ({ ...p, place: placeOf(p) })), [version]);
  const tree = useMemo<TreeNode[]>(() => WAREHOUSES.map((w) => ({
    id: w, label: w,
    children: [...new Set(bins.filter((b) => b.place.startsWith(w)).map((b) => b.category))].sort().map((c) => ({
      id: `${w}/${c}`, label: c,
      children: [...new Set(bins.filter((b) => b.place.startsWith(`${w}/${c}/`)).map((b) => b.place))].sort().map((place) => ({ id: place, label: place.split('/')[2]! })),
    })),
  })), [bins]);
  const at = query.get('at') ?? 'Bristol';
  const [w, c] = at.split('/');
  const expanded = new Set((query.get('tree') ?? [w, c && `${w}/${c}`].filter(Boolean).join(',')).split(',').filter((key) => key && key !== '-'));
  const q = (query.get('q') ?? '').toLowerCase();
  const rows = bins.filter((b) => (b.place === at || b.place.startsWith(`${at}/`)) && (!q || `${b.name} ${b.id}`.toLowerCase().includes(q)));
  const sort = query.get('sort') ?? 'available';
  const short = rows.filter((r) => r.status !== 'active').length;
  const columns: DataColumn<Bin>[] = [
    { id: 'name', label: 'Product', value: (p) => p.name, render: (p) => <Link href={`/products?open=${p.id}`}>{p.name}</Link>, sortable: true, minWidth: 280 },
    { id: 'status', label: 'Stock', value: (p) => productStatus[p.status].label, status: (p) => productStatus[p.status].tone as 'success', sortable: true, minWidth: 130 },
    { id: 'place', label: 'Bay', value: (p) => p.place.split('/')[2]!, sortable: true, minWidth: 80 },
    { id: 'hand', label: 'On hand', value: (p) => p.onHand, numeric: true, sortable: true, minWidth: 100 },
    { id: 'available', label: 'Available', value: (p) => p.onHand - p.reserved, numeric: true, sortable: true, minWidth: 110 },
    { id: 'reorder', label: 'Reorder at', value: (p) => p.reorderAt, numeric: true, sortable: true, minWidth: 120 },
  ];

  return (
    <Screen id="stock" what="stock" header={<PageHeader title="Stock" meta="What is on the shelf, by warehouse, aisle and bay" />} skeleton={<TableSkeleton label="stock" />}>
      {(screen) => {
        if (screen.empty) return <EmptyState icon={<Icon name="warehouse" />} title="No stock on record">Stock appears here once products are imported with a quantity.</EmptyState>;
        const places = (
          <Tree aria-label="Locations" nodes={tree} selectedKeys={[at]} disallowEmptySelection expandedKeys={expanded}
            onExpandedChange={(keys) => setQuery({ tree: [...keys].join(',') || '-' }, { replace: true })}
            onSelectionChange={(keys) => {
              const key = [...(keys as Set<string>)][0];
              if (!key) return;
              // Choosing a place never opens or closes a branch: only the arrows do.
              // Branches above the choice stay open so it remains in view.
              const parts = key.split('/');
              const open = new Set(expanded);
              for (let depth = 1; depth < parts.length; depth += 1) open.add(parts.slice(0, depth).join('/'));
              setQuery({ at: key, tree: [...open].join(',') || '-' });
            }} />
        );
        const contents = (
          <div className="ws-Stack">
            <div className="ws-Stock-head">
              <div><h2>{at.split('/').join(', ')}</h2><Text role="callout" tone="secondary" aria-live="polite">{plural(rows.length, 'product')}{short > 0 && `, ${number(short)} low or out of stock`}</Text></div>
              <SearchField aria-label="Search this location" placeholder="Search this location" value={query.get('q') ?? ''} onChange={(value) => setQuery({ q: value }, { replace: true })} />
            </div>
            {screen.partial && <RegionError what="live counts from Gdańsk" onRetry={screen.retry} />}
            <DataGrid label={`products in ${at.split('/').join(', ')}`} rows={rows} columns={columns} selectable={false} density="compact"
              sort={{ column: sort.replace(/^-/, ''), direction: sort.startsWith('-') ? 'descending' : 'ascending' }}
              onSortChange={(next) => setQuery({ sort: `${next.direction === 'descending' ? '-' : ''}${String(next.column)}` })}
              filterSummary={q ? `“${q}”` : undefined} onClearFilters={() => setQuery({ q: null })} />
          </div>
        );
        if (narrow) return <div className="ws-Stack"><details className="ws-Places"><summary>Location: {at.split('/').join(', ')}</summary>{places}</details>{contents}</div>;
        return <SplitPane label="Locations" defaultSize={24} storageKey="quayside.stock-split" primary={places}>{contents}</SplitPane>;
      }}
    </Screen>
  );
}
