import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ProcedureSteps } from './ProcedureSteps';

const meta = {
  title: 'Machine/ProcedureSteps',
  component: ProcedureSteps,
  args: {
    label: 'Batch handover',
    steps: [
      { id: 'batch', label: 'Scan batch ticket' },
      { id: 'sample', label: 'Check sample', instruction: 'Match the colour to the signed reference.' },
      { id: 'record', label: 'Record the result' },
    ],
    current: 1,
  },
  decorators: [(Story) => <div style={{ inlineSize: 'min(25rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof ProcedureSteps>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Complete: Story = { args: { current: 3 } };
export const Empty: Story = { args: { steps: [] } };

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step');
    await expect(canvas.getByRole('status')).toHaveTextContent('Step 2 of 3');
  },
};
