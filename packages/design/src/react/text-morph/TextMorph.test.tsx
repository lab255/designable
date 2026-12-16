// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import { sharedPrefix, TextMorph } from './TextMorph';

test('the shared start is measured in whole characters', () => {
  expect(sharedPrefix('Copy', 'Copied')).toBe('Cop');
  expect(sharedPrefix('Verify', 'Verifying…')).toBe('Verify');
  expect(sharedPrefix('Verifying…', 'Verified')).toBe('Verif');
  expect(sharedPrefix('Send', 'Sent')).toBe('Sen');
  expect(sharedPrefix('Save', 'Done')).toBe('');
  // An emoji with a modifier is one character: never split it.
  expect(sharedPrefix('Hi 👍🏽', 'Hi 👍🏿')).toBe('Hi ');
});

test('assistive technology gets the current text once', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  await act(async () => root.render(<TextMorph reserve={['Copied']}>Copy</TextMorph>));
  await act(async () => root.render(<TextMorph reserve={['Copied']}>Copied</TextMorph>));
  const spoken = [...host.querySelectorAll('*')]
    .filter((el) => !el.closest('[aria-hidden="true"]') && el.children.length === 0)
    .map((el) => el.textContent);
  expect(spoken).toEqual(['Copied']);
  // The prefix and the new ending are drawn as separate parts.
  expect(host.querySelector('.able-TextMorph-text')?.firstChild?.textContent).toBe('Cop');
  act(() => root.unmount());
});
