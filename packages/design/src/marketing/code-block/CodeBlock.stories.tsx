import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { Stage } from '../__fixtures__/brands';
import { CodeBlock } from './CodeBlock';

const install = 'curl -fsSL https://get.meridian.example | sh\nmeridian flash --board imx8 --card auto';

const meta = {
  title: 'Marketing/Article/CodeBlock',
  component: CodeBlock,
  args: { code: install, language: 'Shell', onCopy: fn() },
  decorators: [(Story) => <Stage><div style={{ maxInlineSize: '40rem', marginInline: 'auto' }}><Story /></div></Stage>],
} satisfies Meta<typeof CodeBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const k = (text: string) => ({ text, kind: 'keyword' as const });
const s = (text: string) => ({ text, kind: 'string' as const });
const n = (text: string) => ({ text, kind: 'number' as const });
const c = (text: string) => ({ text, kind: 'comment' as const });

/** Tokens from a highlighter, a file name, line numbers, and two marked runs of lines. */
export const Highlighted: Story = {
  args: {
    title: 'first_move.py',
    language: 'Python',
    lineNumbers: true,
    highlight: [3, [6, 7]],
    code: [
      [k('from'), ' meridian ', k('import'), ' Machine'],
      '',
      ['machine = Machine.connect(', s('"bench.local"'), ')'],
      ['machine.home(', s('"x"'), ')'],
      '',
      ['plan = machine.plan(x=', n('120.0'), ', velocity=', n('250.0'), ')  ', c('# nothing moves yet, this only asks for the plan')],
      ['machine.run(plan, trace=', s('"first-move.trace"'), ')'],
    ],
  },
};

/** Short and long, with and without a name. Only the one that scrolls is a keyboard stop. */
export const Variants: Story = {
  render: () => (
    <Stack gap="lg">
      <CodeBlock code="meridian doctor" />
      <CodeBlock code="meridian export --project northfield --include traces,settings,alarms --format archive --output northfield.zip" />
      <CodeBlock title="A long command" language="Shell" code="meridian trace --axis x --signal following-error --rate 1000 --from 2026-11-18T09:00 --to 2026-11-18T09:05 --out trace.csv" />
    </Stack>
  ),
};

function stubClipboard(writeText: (text: string) => Promise<void>) {
  const before = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  return () => { if (before) Object.defineProperty(navigator, 'clipboard', before); else Reflect.deleteProperty(navigator, 'clipboard'); };
}

/** Copied by keyboard, confirmed in place and announced. Line numbers and marks are never copied. */
export const CopyByKeyboard: Story = {
  ...Highlighted,
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const write = fn(async () => {});
    const restore = stubClipboard(write);
    try {
      const canvas = within(canvasElement);
      const button = canvas.getByRole('button', { name: 'Copy' });
      await expect(button).toHaveAccessibleDescription('first_move.py');
      await userEvent.tab();
      await expect(button).toHaveFocus();
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(button).toHaveAccessibleName('Copied'));
      await waitFor(() => expect(document.querySelector('[data-able-announcer]')).toHaveTextContent('Copied'));
      await expect(write).toHaveBeenCalledWith(expect.stringMatching(/^from meridian import Machine\n\nmachine = Machine/));
      await expect(args.onCopy).toHaveBeenCalled();
      await expect(button).toHaveFocus();
    } finally { restore(); }
  },
};

/** The browser says no: the code is selected, and the block says so. */
export const CopyRefused: Story = {
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const restore = stubClipboard(() => Promise.reject(new Error('denied')));
    try {
      const canvas = within(canvasElement);
      await userEvent.click(canvas.getByRole('button', { name: 'Copy' }));
      await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent(/did not allow copying/));
      await expect(window.getSelection()?.toString()).toContain('meridian flash');
    } finally { restore(); }
  },
};
