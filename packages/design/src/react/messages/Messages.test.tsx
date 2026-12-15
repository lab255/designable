import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MessagesProvider, useMessages } from './Messages';
import { defineMessages, enMessages, type Messages, type Strings } from './catalogue';

test('English catalogues expose nonempty text or a formatter for every key', () => {
  const example = defineMessages('dispatch', { count: (n: number) => String(n) });
  expect(example.dispatch.count(3)).toBe('3');
  for (const [namespace, entries] of Object.entries(enMessages)) {
    expect(Object.keys(entries).length, namespace).toBeGreaterThan(0);
    for (const [key, value] of Object.entries(entries)) {
      expect(
        typeof value === 'function' || (typeof value === 'string' && value.trim() !== ''),
        namespace + '.' + key,
      ).toBe(true);
    }
  }
});

function Readout({ strings }: { strings?: Strings<'pagination'> }) {
  const m = useMessages('pagination', strings);
  return <span>{[m.label, m.previous, m.next, m.summary(1, 4, 'fr-FR')].join('/')}</span>;
}
test('nested providers merge individual keys and component overrides stay local', () => {
  const messages: Messages = {
    pagination: { previous: 'Avant', next: 'Après', summary: (n, total) => n + ' sur ' + total },
  };
  const html = renderToStaticMarkup(
    <MessagesProvider messages={messages}>
      <MessagesProvider messages={{ pagination: { next: 'Suivante' } }}>
        <Readout strings={{ previous: 'Précédente', next: undefined, summary: undefined }} />
      </MessagesProvider>
      <Readout />
    </MessagesProvider>,
  );
  expect(html).toBe(
    '<span>Pagination/Précédente/Suivante/1 sur 4</span><span>Pagination/Avant/Après/1 sur 4</span>',
  );
});
