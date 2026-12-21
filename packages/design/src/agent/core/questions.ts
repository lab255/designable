import type { AgentAnswer, AskUserInput } from './types';

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function validAnswer(q: AskUserInput, answer: AgentAnswer, machine: boolean) {
  const choice = (value: string) => q.options?.some(o => o.id === value);
  if (machine) return q.kind === 'choice' && typeof answer === 'string' && choice(answer);
  if (q.kind === 'form') {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer) ||
      Object.keys(answer).some(key => !q.fields?.some(f => f.id === key))) return false;
    return q.fields?.every(field => {
      const value = Object.hasOwn(answer, field.id) ? answer[field.id] : undefined;
      if (value === undefined || value === '') return !field.required;
      switch (field.type) {
        case 'text': return typeof value === 'string' && (!field.required || !!value.trim());
        case 'number': return typeof value === 'number' && Number.isFinite(value);
        case 'date': return typeof value === 'string' && validDate(value);
        case 'select': return typeof value === 'string' && field.options?.includes(value);
        case 'switch': return typeof value === 'boolean';
      }
    });
  }
  if (typeof answer === 'string')
    return !!answer.trim() && (q.kind === 'text' || q.allowOther !== false || q.kind === 'choice' && choice(answer));
  return q.kind === 'multi' && Array.isArray(answer) && new Set(answer).size === answer.length && answer.every(choice);
}
