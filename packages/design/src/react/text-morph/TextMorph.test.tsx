// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import { sharedPrefix, sharedRun, TextMorph } from './TextMorph';

test('the shared start is measured in whole characters', () => {
  expect(sharedPrefix('Copy', 'Copied')).toBe('Cop');
  expect(sharedPrefix('Verify', 'Verifying…')).toBe('Verify');
  expect(sharedPrefix('Verifying…', 'Verified')).toBe('Verif');
  expect(sharedPrefix('Send', 'Sent')).toBe('Sen');
  expect(sharedPrefix('Save', 'Done')).toBe('');
  // An emoji with a modifier is one character: never split it.
  expect(sharedPrefix('Hi 👍🏽', 'Hi 👍🏿')).toBe('Hi ');
});

test('the shared run can sit anywhere, with text changing on either side', () => {
  expect(sharedRun('Verified', 'Not verified')).toEqual({ shared: 'erified', before: 'V', after: '', head: 'Not v', tail: '' });
  expect(sharedRun('Verified', 'Verify failed')).toEqual({ shared: 'Verif', before: '', after: 'ied', head: '', tail: 'y failed' });
  expect(sharedRun('Verifying…', 'Verified').shared).toBe('Verif');
  expect(sharedRun('Copy', 'Copied')).toEqual({ shared: 'Cop', before: '', after: 'y', head: '', tail: 'ied' });
  expect(sharedRun('Upload', 'Uploaded')).toEqual({ shared: 'Upload', before: '', after: '', head: '', tail: 'ed' });
  expect(sharedRun('Sync now', 'Syncing')).toEqual({ shared: 'Sync', before: '', after: ' now', head: '', tail: 'ing' });
  expect(sharedRun('Retry upload', 'Upload failed').shared).toBe('pload');
  // A short run in the middle is a coincidence: no shared part.
  expect(sharedRun('Save', 'Done').shared).toBe('');
  // A short shared start still counts.
  expect(sharedRun('Send', 'Sent').shared).toBe('Sen');
  expect(sharedRun('Hi 👍🏽', 'Hi 👍🏿').shared).toBe('Hi ');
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
  // The shared run and the new ending are drawn as separate parts.
  expect(host.querySelector('.able-TextMorph-shared')?.textContent).toBe('Cop');
  expect([...host.querySelectorAll('.able-TextMorph-part')].map((p) => p.textContent)).toEqual(['', 'ied']);
  act(() => root.unmount());
});
