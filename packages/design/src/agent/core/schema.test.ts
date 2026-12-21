import { expect, it } from 'vitest';
import { parsePartial } from './partial';
import { validates } from './schema';
import type { JsonSchema } from './types';

it('validates nested JSON, required own keys, enum and bounds without coercion', () => {
  const schema: JsonSchema = { type: 'object', required: ['id', 'items'], additionalProperties: false,
    properties: {
      id: { type: 'string', minLength: 1, maxLength: 2 },
      items: { type: 'array', minItems: 1, maxItems: 2, items: { type: 'integer', minimum: 1, maximum: 3 } },
      kind: { enum: ['a', 'b'] },
    } };
  const input = { id: '📦', kind: 'a', items: [1, 3] };
  expect(validates(schema, input)).toBe(true);
  for (const patch of [{ id: '' }, { id: 'abc' }, { id: 1 }, { items: [] }, { items: [2, 2, 2] },
    { items: ['1'] }, { items: [1.2] }, { items: [0] }, { items: [4] }, { kind: 'c' }, { constructor: true }])
    expect(validates(schema, { ...input, ...patch })).toBe(false);
  expect(validates({ required: ['constructor'] }, {})).toBe(false);
  for (const value of [Infinity, NaN, undefined, new Date(), { x: () => {} }]) expect(validates({}, value)).toBe(false);
});
it('extracts complete ids even when the following input is truncated or escaped', () => {
  expect(parsePartial('{"id":"orders/42","data":[{"n":1,"missing":')).toEqual({ id: 'orders/42', data: [{ n: 1 }] });
  expect(parsePartial('{"id":"orders/42","text":"a,b')).toEqual({ id: 'orders/42' });
  expect(parsePartial('{"id":"orders/4')).toBeUndefined();
  expect(parsePartial('{"id":"orders/42"')).toEqual({ id: 'orders/42' });
  expect(parsePartial('{bad}')).toBeUndefined();
});

it('supports nullable MCP inputs, exact literals, Unicode patterns and alternatives', () => {
  const schema: JsonSchema = { type: ['string', 'null'], pattern: '^MP-[0-9]+$' };
  expect(validates(schema, null)).toBe(true);
  expect(validates(schema, 'MP-1')).toBe(true);
  expect(validates(schema, 'MP-a')).toBe(false);
  expect(validates(schema, 1)).toBe(false);
  expect(validates({ const: false }, true)).toBe(false);
  expect(validates({ const: null }, null)).toBe(true);
  const branches: JsonSchema[] = [{ const: 1 }, { type: 'integer' }];
  expect(validates({ anyOf: branches }, 1)).toBe(true);
  expect(validates({ oneOf: branches }, 1)).toBe(false);
  expect(validates({ oneOf: branches }, 2)).toBe(true);
  expect(validates({ anyOf: branches }, '1')).toBe(false);
});

it('refuses unsupported constraints, even in unused branches and optional properties', () => {
  const unknown = { type: 'string', minProperties: 3 } as JsonSchema;
  expect(validates(unknown, 'x')).toBe(false);
  expect(validates({ properties: { optional: unknown } }, {})).toBe(false);
  expect(validates({ anyOf: [{}, unknown] }, 1)).toBe(false);
  expect(validates({ pattern: '[' }, 'x')).toBe(false);
});

it('waits for a delimiter before marking a numeric target', () => {
  expect(parsePartial('{"row":1')).toBeUndefined();
  expect(parsePartial('{"id":"a","row":1.2e3')).toEqual({ id: 'a' });
  expect(parsePartial('{"row":12,')).toEqual({ row: 12 });
  expect(parsePartial('{"row":12}')).toEqual({ row: 12 });
});
