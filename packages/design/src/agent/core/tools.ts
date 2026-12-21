import type { MessageCatalogue } from '../../react/messages/catalogue';
import type { AgentTool, AskUserInput, JsonSchema, PresentOptionsInput } from './types';

const text: JsonSchema = { type: 'string', minLength: 1 };
const object = (properties: Record<string, JsonSchema>, ...required: string[]): JsonSchema =>
  ({ type: 'object', properties, required, additionalProperties: false });
const list = (items: JsonSchema, minItems = 1, maxItems?: number): JsonSchema =>
  ({ type: 'array', items, minItems, maxItems });
const request = object({ tool: text, input: {} }, 'tool', 'input');
const choice = object({ id: text, label: text, detail: text, preview: request }, 'id', 'label');
const field = object({
  id: text, label: text, type: { enum: ['text', 'number', 'date', 'select', 'switch'] },
  options: list(text), required: { type: 'boolean' },
}, 'id', 'label', 'type');
const option = object({ id: text, label: text, summary: text, calls: list(request) }, 'id', 'label', 'calls');

export function builtins(m: MessageCatalogue['agentCore']): AgentTool[] {
  return [
    { name: 'show_target', title: m.showTarget, description: 'Point out evidence without changing focus.',
      risk: 'view', effect: 'read', input: object({ target: text }, 'target'),
      targets: targetsOf },
    { name: 'ask_user', title: m.askUser, description: 'Ask the person a question and wait for the answer.',
      risk: 'view', effect: 'read', targets: targetsOf, input: object({
        question: text, context: text, target: text, kind: { enum: ['choice', 'multi', 'text', 'form'] },
        options: list(choice), fields: list(field, 1, 5), allowOther: { type: 'boolean' },
      }, 'question', 'kind') },
    { name: 'present_options', title: m.presentOptions, description: 'Compare options without applying them.',
      risk: 'view', effect: 'preview',
      input: object({ title: text, options: list(option), recommended: text }, 'title', 'options') },
  ];
}

function targetsOf(input: unknown) {
  const target = (input as { target?: unknown } | undefined)?.target;
  return typeof target === 'string' ? [target] : [];
}
const unique = (items: { id: string }[]) => new Set(items.map(o => o.id)).size === items.length;

/** Cross-field rules beyond the JSON Schema subset. */
export function validBuiltin(name: string, input: unknown, machine: boolean) {
  if (name === 'ask_user') {
    const { kind, fields, options } = input as AskUserInput;
    if (machine && kind !== 'choice') return false;
    if (kind === 'form') return !!fields && unique(fields) && fields.every(f => f.type !== 'select' || f.options);
    if (kind === 'text') return true;
    return !!options && unique(options) && (kind === 'multi' || (options.length >= 2 && options.length <= 4));
  }
  if (name === 'present_options') {
    const { options, recommended } = input as PresentOptionsInput;
    return unique(options) && (!recommended || options.some(o => o.id === recommended));
  }
  return true;
}

/** Page registrations shadow provider tools until unmount. Built-ins are reserved. */
export class ToolRegistry {
  private pages = new Set<readonly AgentTool[]>();
  register(tools: readonly AgentTool[]) {
    this.pages.add(tools);
    return () => { this.pages.delete(tools); };
  }
  list(provider: readonly AgentTool[] = [], messages: MessageCatalogue['agentCore']) {
    const tools = new Map<string, AgentTool>();
    for (const group of [provider, ...this.pages, builtins(messages)])
      for (const tool of group) tools.set(tool.name, tool);
    return [...tools.values()];
  }
}
