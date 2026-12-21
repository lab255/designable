import type { JsonSchema } from './types';

const supported = new Set([
  'type', 'title', 'description', 'properties', 'required', 'additionalProperties', 'enum', 'const', 'pattern',
  'anyOf', 'oneOf', 'items', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum',
  'minLength', 'maxLength', 'minItems', 'maxItems',
]);
const types = new Set(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null']);

// Inspect every branch, including absent optional fields and unused alternatives.
// Ignoring an unsupported keyword could turn an invalid request into a write.
function known(s: JsonSchema, depth: number): boolean {
  if (depth > 100 || !s || typeof s !== 'object' || Array.isArray(s) ||
    Object.keys(s).some(key => !supported.has(key))) return false;
  if (s.type !== undefined) {
    const names = typeof s.type === 'string' ? [s.type] : s.type;
    if (!Array.isArray(names) || !names.length || !names.every(name => types.has(name))) return false;
  }
  for (const group of [s.anyOf, s.oneOf])
    if (group !== undefined && (!Array.isArray(group) || !group.length || !group.every(child => known(child, depth + 1)))) return false;
  if (s.properties && !Object.values(s.properties).every(child => known(child, depth + 1))) return false;
  if (s.items !== undefined && !known(s.items, depth + 1)) return false;
  if (s.additionalProperties !== undefined && typeof s.additionalProperties !== 'boolean') return false;
  if (s.pattern !== undefined) {
    if (typeof s.pattern !== 'string') return false;
    try { new RegExp(s.pattern, 'u'); } catch { return false; }
  }
  return true;
}

/** Accept JSON values only, including in unconstrained branches of an input. */
export function validates(schema: JsonSchema, value: unknown): boolean {
  return known(schema, 0) && matches(schema, value, 0);
}

function matches(schema: JsonSchema, value: unknown, depth: number): boolean {
  if (Object.hasOwn(schema, 'const') && value !== schema.const) return false;
  if (schema.anyOf && !schema.anyOf.some(child => matches(child, value, depth + 1))) return false;
  if (schema.oneOf && schema.oneOf.filter(child => matches(child, value, depth + 1)).length !== 1) return false;
  if (depth > 100 || (schema.enum && !schema.enum.some(item => item === value))) return false;
  const kind = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  if (schema.type) {
    const names = typeof schema.type === 'string' ? [schema.type] : schema.type;
    if (!names.some(name => name === 'integer' ? Number.isInteger(value) : name === kind)) return false;
  }
  if (typeof value === 'number') return Number.isFinite(value) &&
    value >= (schema.minimum ?? -Infinity) && value <= (schema.maximum ?? Infinity) &&
    value > (schema.exclusiveMinimum ?? -Infinity) && value < (schema.exclusiveMaximum ?? Infinity);
  if (typeof value === 'string') {
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) return false;
    const length = Array.from(value).length;
    return length >= (schema.minLength ?? 0) && length <= (schema.maxLength ?? Infinity);
  }
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) return false;
    for (const item of value) if (!matches(schema.items ?? {}, item, depth + 1)) return false;
    return true;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== null && proto !== Object.prototype && Object.getPrototypeOf(proto) !== null) return false;
    if (schema.required?.some(key => !Object.hasOwn(value, key))) return false;
    return Object.entries(value).every(([key, item]) => {
      const field = schema.properties && Object.hasOwn(schema.properties, key) ? schema.properties[key] : undefined;
      return (!!field || schema.additionalProperties !== false) && matches(field ?? {}, item, depth + 1);
    });
  }
  return value === null || typeof value === 'boolean';
}
