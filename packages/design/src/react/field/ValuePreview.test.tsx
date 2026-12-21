// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { InlineEdit } from '../inline-edit/InlineEdit';
import { FieldGhost } from './FieldGhost';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it.each(['Rotterdam', '', ' Rotterdam '])('leaves the committed value "%s" untouched on blur or Enter', value => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  const save = vi.fn();
  const view = render(<InlineEdit label="Port" value={value} ghostValue="Gdańsk" onSave={save} />);
  const open = () => {
    fireEvent.click(view.getByRole('button', { name: /Edit Port/ }));
    return view.getByRole('textbox') as HTMLInputElement;
  };
  const input = open();
  expect(input.value).toBe(value);
  expect(input.placeholder).toBe('Gdańsk');
  fireEvent.blur(input, { relatedTarget: document.body });
  expect(view.queryByRole('textbox')).toBeNull();
  fireEvent.keyDown(open(), { key: 'Enter' });
  expect(save).not.toHaveBeenCalled();
  const edited = open();
  fireEvent.change(edited, { target: { value: 'Hamburg' } });
  fireEvent.blur(edited, { relatedTarget: document.body });
  expect(save).toHaveBeenCalledExactlyOnceWith('Hamburg');
});

it('keeps one resize observer while the proposed text changes', () => {
  const observe = vi.fn(), disconnect = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe = observe; disconnect = disconnect; });
  const preview = (value: string) => <div><input className="able-Field-input" /><FieldGhost value={value} /></div>;
  const view = render(preview('Gdańsk'));
  view.rerender(preview('Hamburg'));
  expect(observe).toHaveBeenCalledTimes(2);
  expect(disconnect).not.toHaveBeenCalled();
  view.unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});
