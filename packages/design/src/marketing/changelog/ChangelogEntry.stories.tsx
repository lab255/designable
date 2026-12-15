import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stage } from '../__fixtures__/brands';
import { ChangelogEntry } from './ChangelogEntry';

const meta = {
  title: 'Marketing/Article/ChangelogEntry',
  component: ChangelogEntry,
  args: {
    id: 'v4-2-0',
    version: '4.2.0',
    date: '2026-11-18',
    title: 'Plans you can read before you run them',
    changes: [
      { kind: 'breaking', description: 'A move outside the axis limits is now refused. It used to be clipped.' },
      { kind: 'added', description: 'A plan prints its duration, its peak speed and the limit that held it back.' },
      { kind: 'changed', description: 'Homing creeps at a tenth of the limit by default, down from a quarter.' },
      { kind: 'fixed', description: 'An axis no longer reports “homed” if the switch was already closed at power-on.' },
      { kind: 'removed', description: 'The serial console on port 4.' },
      { kind: 'security', description: 'The agent checks an update’s signature again after a restart.' },
    ],
  },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof ChangelogEntry>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every kind of change. Only a breaking one is coloured, and it carries a glyph as well. */
export const Default: Story = {};
