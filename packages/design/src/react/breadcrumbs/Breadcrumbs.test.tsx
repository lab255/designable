import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { createKit } from '../../kit/kit';
import { DesignProvider } from '../provider/DesignProvider';
import { Breadcrumb, Breadcrumbs, type BreadcrumbsProps } from './Breadcrumbs';

function trail(language: 'technical' | 'friendly', variant?: BreadcrumbsProps['variant']) {
  return renderToStaticMarkup(
    <DesignProvider kit={createKit({ language })}>
      <Breadcrumbs variant={variant}>
        <Breadcrumb>Projects</Breadcrumb>
        <Breadcrumb>Lighting</Breadcrumb>
      </Breadcrumbs>
    </DesignProvider>,
  );
}

test('the default trail follows the language before measurement', () => {
  expect(trail('technical')).toContain('data-variant="chevron"');
  expect(trail('friendly')).toContain('data-variant="pill"');
});

test.each(['button', 'chevron', 'pill'] as const)('%s overrides either language and keeps the current page', (variant) => {
  for (const language of ['technical', 'friendly'] as const) {
    const html = trail(language, variant);
    expect(html).toContain('data-variant="' + variant + '"');
    expect(html).toMatch(/<nav.*<ol.*aria-current="page"[^>]*>Lighting<\/span>/);
  }
});
