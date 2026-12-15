import { useMemo, useState } from 'react';
import {
  Badge, Banner, Breadcrumb, Breadcrumbs, Button, ButtonLink, Checkbox, FileUpload, Heading, Icon, Link, ListBoxItem, ProgressBar, Radio, RadioGroup, Select,
  Text, TextField, Wizard, useFileUpload,
} from '@able.online/design/react';
import { focusWhenDrawn } from '../app/focus';
import { PageHeader, Screen, useTitle } from '../ui/Screen';
import { PanelSkeleton } from '../ui/bits';
import { useDemo } from '../app/demo';
import { useUnsavedGuard } from '../app/Shell';
import { setQuery, useRoute } from '../app/router';
import { add, all } from '../app/store';
import { number, plural } from '../data/format';
import { ME, NOW, WAREHOUSES } from '../data/seed';
import type { Customer, Product } from '../data/types';

type Kind = 'products' | 'customers';
interface Target { id: string; label: string; required: boolean; hint: string; guess: RegExp; check?: (value: string, rows: string[]) => string | null }
const isNumber = (v: string) => /^\d+([.,]\d+)?$/.test(v.trim());
const toNumber = (v: string) => Number(v.trim().replace(',', '.'));

const TARGETS: Record<Kind, Target[]> = {
  products: [
    { id: 'code', label: 'Code', required: true, hint: 'Your own number for the product', guess: /item|code|sku|number/i },
    { id: 'name', label: 'Name', required: true, hint: 'As it reads on orders and labels', guess: /desc|name|title/i },
    { id: 'price', label: 'Price', required: true, hint: 'Trade price in euros, without tax', guess: /price/i, check: (v) => (isNumber(v) ? null : 'The price is not a number') },
    { id: 'category', label: 'Category', required: false, hint: 'Groups products in lists and reports', guess: /group|categ|family/i },
    { id: 'stock', label: 'On hand', required: false, hint: 'How many are on the shelf today', guess: /qty|stock|hand/i, check: (v) => (!v || isNumber(v) ? null : 'The quantity is not a number') },
  ],
  customers: [
    { id: 'name', label: 'Name', required: true, hint: 'The company, as it reads on invoices', guess: /company|name|account/i },
    { id: 'email', label: 'Email', required: true, hint: 'Where confirmations go', guess: /mail/i, check: (v) => (/^\S+@\S+\.\S+$/.test(v) ? null : 'This is not an email address') },
    { id: 'city', label: 'City', required: false, hint: 'Used to pick the nearest warehouse', guess: /city|town|place/i },
    { id: 'country', label: 'Country', required: false, hint: 'Decides tax and customs papers', guess: /country|land/i },
  ],
};

const SAMPLES: Record<Kind, { file: string; text: string }> = {
  products: { file: 'tarn-metals-winter.csv', text: ['Item no,Description,Group,Trade price,Qty in stock',
    'TM-4001,"Mooring cleat, 200 mm",Deck,34.50,120', 'TM-4002,"Mooring cleat, 250 mm",Deck,41.90,86', 'TM-4003,"Fairlead, stainless",Deck,18.20,240', 'TM-4004,"Bow roller, 10 kg",Deck,96.00,18', 'TM-4005,"Deck hatch, 420 mm",Deck,212.00,9',
    'TM-4006,"Folding padeye",Deck,call,44', 'TM-4007,"Stanchion base",Deck,27.40,160', 'TM-4008,"Rail fitting, 60°",Rails,15.75,310', 'TM-4009,"Rail tube, 25 mm",Rails,22.10,95', 'TM-4010,"Rail end cap",Rails,,500',
    'TM-4011,"Hinge, offset",Hatches,12.60,180', 'TM-4012,"Gas strut, 200 N",Hatches,19.95,72', 'TM-4013,"Anode, hull, 1.2 kg",Corrosion,9.80,400', 'TM-4014,"Anode, shaft, 30 mm",Corrosion,7.25,380', 'TM-4015,,Corrosion,11.40,60',
    'TM-4016,"Boarding ladder, 4 step",Deck,148.00,14'].join('\n') },
  customers: { file: 'boat-show-accounts.csv', text: ['Company,Email address,Town,Country', 'Larkspur Boatyard,stores@larkspur.example,Plymouth,United Kingdom', 'Vliet Marine,inkoop@vlietmarine.example,Den Helder,Netherlands', 'Osprey Sailworks,orders@ospreysail.example,Cork,Ireland', 'Delta Dredging,delta-dredging.example,Antwerp,Belgium', 'Mewa Yachts,biuro@mewayachts.example,Gdańsk,Poland'].join('\n') },
};

/** Reads CSV with quoted values and either comma or semicolon. */
function parseCsv(text: string): string[][] {
  const separator = (text.split('\n')[0]!.match(/;/g)?.length ?? 0) > (text.split('\n')[0]!.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === separator) { rows.at(-1)!.push(cell); cell = ''; }
    else if (ch === '\n') { rows.at(-1)!.push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += ch;
  }
  rows.at(-1)!.push(cell);
  return rows.filter((r) => r.some((c) => c.trim()));
}

type Step = 'company' | 'what' | 'file' | 'match' | 'check';
const STEPS: Record<Step, string> = { company: 'Company', what: 'What', file: 'File', match: 'Columns', check: 'Check' };

export function ImportPage({ welcome = false }: { welcome?: boolean }) {
  useTitle(welcome ? 'Set up your workspace' : 'Import data', welcome ? undefined : 'Imports');
  return (
    <Screen id="import" what="imports" skeleton={<PanelSkeleton label="import" lines={6} />} header={
      <PageHeader
        breadcrumbs={welcome ? undefined : <Breadcrumbs><Breadcrumb><Link href="/imports">Imports</Link></Breadcrumb><Breadcrumb><Link>Import data</Link></Breadcrumb></Breadcrumbs>}
        title={welcome ? 'Set up your workspace' : 'Import data'}
        meta={welcome ? 'Five short steps. You can change any of this later in Settings.' : 'Nothing is added until the last step.'} />
    }>
      {() => <ImportWizard welcome={welcome} />}
    </Screen>
  );
}

function ImportWizard({ welcome }: { welcome: boolean }) {
  const { query } = useRoute();
  const demo = useDemo();
  const order: Step[] = welcome ? ['company', 'what', 'file', 'match', 'check'] : ['what', 'file', 'match', 'check'];
  const [kind, setKind] = useState<Kind>(query.get('kind') === 'customers' ? 'customers' : 'products');
  const [company, setCompany] = useState({ name: '', warehouse: 'Bristol' });
  const [table, setTable] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [fixes, setFixes] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<Set<number>>(new Set());
  const [tried, setTried] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [finished, setFinished] = useState<{ added: number; skipped: number } | null>(null);

  const uploads = useFileUpload({
    upload: async (file, { onProgress, signal }) => {
      for (let percent = 10; percent <= 90; percent += 20) {
        await new Promise((resolve) => setTimeout(resolve, 60));
        if (signal.aborted) return;
        onProgress(percent);
      }
      if (demo === 'save-fails') throw new Error('The connection dropped. Try again.');
      const rows = parseCsv(await file.text());
      if (rows.length < 2) throw new Error('This file has no rows under its headings. Check that it is the right one.');
      setTable(rows);
      setFixes({});
      setSkip(new Set());
      setMapping(Object.fromEntries(TARGETS[kind].map((t) => [t.id, String(rows[0]!.findIndex((h) => t.guess.test(h)))])));
    },
  });
  const uploaded = uploads.files.some((f) => f.status === 'done') && table.length > 1;

  // A step past the file makes no sense without one: after a reload, go back to it.
  const asked = order.indexOf((query.get('step') ?? order[0]) as Step);
  const current = Math.min(asked < 0 ? 0 : asked, uploaded ? order.length : order.indexOf('file'));
  const step = order[current]!;
  const go = (next: number) => { setTried(false); setQuery({ step: order[next]! }); };
  useUnsavedGuard(uploaded && !finished);

  const targets = TARGETS[kind];
  const headers = table[0] ?? [];
  const body = table.slice(1);
  const read = (row: number, id: string) => fixes[`${row}.${id}`] ?? body[row]?.[Number(mapping[id])] ?? '';
  const problems = useMemo(() => body.flatMap((_, row) => targets.flatMap((t) => {
    if (Number(mapping[t.id]) < 0) return [];
    const value = body[row]?.[Number(mapping[t.id])] ?? '';
    const message = !value.trim() ? (t.required ? `${t.label} is missing` : null) : t.check?.(value, body[row]!) ?? null;
    return message ? [{ row, target: t, message }] : [];
  })), [body, targets, mapping]);
  const open = problems.filter((p) => {
    if (skip.has(p.row)) return false;
    const value = read(p.row, p.target.id);
    return !value.trim() || !!p.target.check?.(value, body[p.row]!);
  });
  const ready = body.length - skip.size;
  const unmatched = targets.filter((t) => t.required && Number(mapping[t.id] ?? -1) < 0);

  const run = async () => {
    setFailed(false);
    for (let percent = 0; percent <= 100; percent += 20) {
      setProgress(percent);
      await new Promise((resolve) => setTimeout(resolve, 130));
      if (demo === 'save-fails' && percent >= 60) {
        setProgress(null);
        setFailed(true);
        return;
      }
    }
    const rows = body.map((_, i) => i).filter((i) => !skip.has(i));
    if (kind === 'products') {
      add('products', rows.map((i): Product => {
        const price = toNumber(read(i, 'price'));
        const stock = isNumber(read(i, 'stock')) ? toNumber(read(i, 'stock')) : 0;
        return { id: read(i, 'code'), name: read(i, 'name'), category: read(i, 'category') || 'Uncategorised', supplierId: 'S-201', price, cost: Math.round(price * 60) / 100, onHand: stock, reserved: 0, reorderAt: 10, status: stock ? 'active' : 'out', updated: NOW };
      }));
    } else {
      add('customers', rows.map((i, n): Customer => ({ id: `C-${1400 + all('customers').length - 340 + n}`, name: read(i, 'name'), email: read(i, 'email'), city: read(i, 'city') || 'Bristol', country: read(i, 'country') || 'United Kingdom', sector: 'Retail', ownerId: ME, status: 'prospect', creditLimit: 0, balance: 0, orders: 0, since: NOW, phone: '' })));
    }
    add('imports', [{ id: `IMP-${323 + all('imports').length - 8}`, file: uploads.files[0]!.name, kind: kind === 'products' ? 'Products' : 'Customers', personId: ME, at: NOW, rows: body.length, imported: rows.length, skipped: skip.size, status: skip.size ? 'partial' : 'done' }]);
    setProgress(null);
    setFinished({ added: rows.length, skipped: skip.size });
    focusWhenDrawn(() => document.getElementById('import-done'));
  };

  if (finished) {
    return (
      <div className="ws-Finished">
        <Icon name="success" size="large" />
        <h2 id="import-done" tabIndex={-1}>{plural(finished.added, kind === 'products' ? 'product' : 'customer')} imported</h2>
        <Text tone="secondary">
          {finished.skipped ? `${plural(finished.skipped, 'row')} skipped. ` : ''}
          {welcome ? `${company.name} is ready. Orders can come in as soon as someone places one.` : 'They are ready to use on orders.'}
        </Text>
        <div className="ws-Actions">
          <ButtonLink variant="solid" href={kind === 'products' ? `/products?q=${encodeURIComponent(read([...body.keys()].find((i) => !skip.has(i)) ?? 0, 'code').split('-')[0] ?? '')}` : '/customers?status=prospect'}>See the {kind}</ButtonLink>
          {welcome ? <ButtonLink href="/">Go to the overview</ButtonLink> : <ButtonLink href="/imports">All imports</ButtonLink>}
        </div>
      </div>
    );
  }

  const next = () => {
    setTried(true);
    if (step === 'company' && !company.name.trim()) return focusFirstInvalid();
    if (step === 'file' && !uploaded) return document.querySelector<HTMLElement>('.able-FileUpload button')?.focus();
    if (step === 'match' && unmatched.length) return focusFirstInvalid();
    if (step === 'check') {
      if (open.length || !ready) return focusFirstInvalid();
      return void run();
    }
    go(current + 1);
  };

  return (
    <Wizard className="ws-Wizard" current={current} onBack={() => go(current - 1)} onContinue={next} isPending={progress !== null}
      finishLabel={`Import ${plural(ready, kind === 'products' ? 'product' : 'customer')}`}
      steps={order.map((s, i) => ({ label: STEPS[s], complete: i < current }))}>
      {step === 'company' && (
        <div className="ws-Step">
          <Heading level={2}>Tell us about your company</Heading>
          <TextField label="Company name" autoComplete="organization" isRequired value={company.name} onChange={(name) => setCompany({ ...company, name })} isInvalid={tried && !company.name.trim()} errorMessage="Enter your company’s name." description="Shown on labels, invoices and emails." validationBehavior="aria" />
          <RadioGroup label="Main warehouse" value={company.warehouse} onChange={(warehouse) => setCompany({ ...company, warehouse })} description="You can add more later.">
            {WAREHOUSES.map((w) => <Radio key={w} value={w}>{w}</Radio>)}
          </RadioGroup>
        </div>
      )}
      {step === 'what' && (
        <div className="ws-Step">
          <Heading level={2}>What would you like to bring in?</Heading>
          <RadioGroup aria-label="What would you like to bring in?" variant="card" value={kind} isReadOnly={uploaded} onChange={(value) => { setKind(value as Kind); }}
            description={uploaded ? 'Remove the file in the next step to change this.' : undefined}>
            <Radio value="products" description="Codes, names, prices and stock. A supplier’s price file works too.">Products</Radio>
            <Radio value="customers" description="Company names, email addresses and where they are.">Customers</Radio>
          </RadioGroup>
        </div>
      )}
      {step === 'file' && (
        <div className="ws-Step">
          <Heading level={2}>Choose the file</Heading>
          <FileUpload {...uploads} onRemove={(id) => { uploads.onRemove(id); setTable([]); }} label="Spreadsheet" description="CSV, up to 5 MB, with headings in the first row." accept={['.csv', 'text/csv']} maxSize={5_000_000} maxFiles={1} isRequired isInvalid={tried && !uploaded} errorMessage="Add a file, or use the sample." />
          {!uploads.files.length && (
            <Text role="callout" tone="secondary">Nothing to hand?{' '}
              <Button variant="link" onPress={() => {
                uploads.onSelect([new File([SAMPLES[kind].text], SAMPLES[kind].file, { type: 'text/csv' })]);
                requestAnimationFrame(() => document.querySelector<HTMLElement>('.able-FileUpload-remove')?.focus());
              }}>Use the sample file</Button>
            </Text>
          )}
        </div>
      )}
      {step === 'match' && (
        <div className="ws-Step">
          <Heading level={2}>Match your columns</Heading>
          <Text tone="secondary">We matched the headings we recognised. Check that each example looks right.</Text>
          <ul className="ws-Mapping">
            {targets.map((t) => {
              const column = Number(mapping[t.id] ?? -1);
              return (
                <li key={t.id}>
                  <Select label={t.label} isRequired={t.required} necessityIndicator={t.required ? undefined : 'optional'} description={t.hint} selectedKey={String(column)}
                    isInvalid={tried && t.required && column < 0} errorMessage={`Choose the column that holds the ${t.label.toLowerCase()}.`} validationBehavior="aria"
                    onSelectionChange={(key) => { setMapping({ ...mapping, [t.id]: String(key) }); setFixes({}); setSkip(new Set()); }}>
                    {[<ListBoxItem key="-1" id="-1">{t.required ? 'Choose a column' : 'Leave out'}</ListBoxItem>, ...headers.map((h, i) => <ListBoxItem key={i} id={String(i)}>{h}</ListBoxItem>)]}
                  </Select>
                  <div className="ws-Mapping-sample">
                    <Text as="span" role="footnote" tone="secondary">In your file</Text>
                    <span>{column < 0 ? '—' : body.slice(0, 3).map((r) => r[column]).filter(Boolean).join(' · ')}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {step === 'check' && (
        <div className="ws-Step">
          <Heading level={2}>{open.length ? `${plural(open.length, 'row needs', 'rows need')} a look` : 'Everything checks out'}</Heading>
          {failed && <Banner tone="danger" title="The import stopped">The connection dropped before anything was added. Your corrections are kept: try again.</Banner>}
          <Text tone="secondary" aria-live="polite">{number(body.length)} rows in the file. {number(ready)} will be added{skip.size ? `, ${number(skip.size)} skipped` : ''}.</Text>
          {problems.length > 0 && (
            <ul className="ws-Problems">
              {problems.map((p) => {
                const key = `${p.row}.${p.target.id}`;
                const skipped = skip.has(p.row);
                const bad = open.includes(p);
                const others = targets.filter((t) => t.id !== p.target.id).slice(0, 2).map((t) => read(p.row, t.id)).filter(Boolean).join(', ');
                return (
                  <li key={key}>
                    <div className="ws-Two"><strong>Row {p.row + 2}</strong><Text as="span" role="callout" tone="secondary">{others}</Text></div>
                    <TextField label={p.target.label} value={read(p.row, p.target.id)} isDisabled={skipped} isInvalid={bad} validationBehavior="aria"
                      errorMessage={`${p.message}. Correct it, or skip the row.`} onChange={(value) => setFixes({ ...fixes, [key]: value })} />
                    <Checkbox isSelected={skipped} onChange={(on) => { const s = new Set(skip); if (on) s.add(p.row); else s.delete(p.row); setSkip(s); }}>Skip this row</Checkbox>
                  </li>
                );
              })}
            </ul>
          )}
          {!problems.length && (
            <dl className="ws-Totals">
              {targets.filter((t) => Number(mapping[t.id]) >= 0).map((t) => <div key={t.id}><dt>{t.label}</dt><dd>{headers[Number(mapping[t.id])]}</dd></div>)}
            </dl>
          )}
          {problems.length > 0 && !open.length && <Badge tone="success">Ready to import</Badge>}
          {progress !== null && <ProgressBar label="Importing" value={progress} />}
        </div>
      )}
    </Wizard>
  );
}

function focusFirstInvalid() {
  requestAnimationFrame(() => document.querySelector<HTMLElement>('.ws-Wizard [data-invalid] :is(input, button), .ws-Wizard [data-invalid]:is(input, button)')?.focus());
}

