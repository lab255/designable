'use client';

import { createContext, useContext } from 'react';

/**
 * A field error that offers its own fix: the message, and the value that
 * would satisfy it. In the field the fix is a button ("Use sam@example.com");
 * pressing it fills the field, clears the error and keeps focus in the field.
 */
export interface FieldErrorSuggestion {
  message: string;
  /** The value to fill in. */
  suggestion: string;
  /** The words on the button. Defaults to "Use <suggestion>". */
  label?: string;
}

export type FormValidationErrors = Record<string, string | string[] | FieldErrorSuggestion>;

export interface SuggestionContextValue {
  /** The suggestion for a field, by its `name`. */
  get(name: string): FieldErrorSuggestion | undefined;
  /** Fill in a field's suggestion and clear its error. */
  use(name: string, input: HTMLInputElement | HTMLTextAreaElement): void;
}

export const SuggestionContext = /* @__PURE__ */ createContext<SuggestionContextValue | null>(null);

export function useSuggestions() {
  return useContext(SuggestionContext);
}

export function isSuggestion(value: unknown): value is FieldErrorSuggestion {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && 'suggestion' in value;
}

/** Sets a field's value the way typing would, so a controlled or uncontrolled field, and React Aria, all hear it. */
export function fill(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
