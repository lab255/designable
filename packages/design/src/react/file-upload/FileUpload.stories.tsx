'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { I18nProvider } from '../inputs';
import { Stack } from '../layout/Layout';
import { FileUpload } from './FileUpload';
import { useFileUpload, type UploadItem } from './useFileUpload';

const meta = {
  title: 'Components/FileUpload',
  component: FileUpload,
  args: {
    label: 'Photos of the fault',
    description: 'JPG or PNG, up to 10 MB each.',
    accept: ['image/jpeg', 'image/png'],
    maxSize: 10_000_000,
    files: [],
    onSelect: fn(),
    onRemove: fn(),
    onRetry: fn(),
  },
  decorators: [(Story) => <div style={{ inlineSize: 'min(26rem, 100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof FileUpload>;

export default meta;
type Story = StoryObj<typeof meta>;

const files: UploadItem[] = [
  { id: 'a', name: 'control-panel.jpg', size: 2_430_000, status: 'done' },
  { id: 'b', name: 'conveyor-belt-left-side-close-up.jpg', size: 4_810_000, status: 'uploading', progress: 62 },
  { id: 'c', name: 'motor-plate.png', size: 1_120_000, status: 'error', error: 'The connection dropped. Try again.' },
  { id: 'd', name: 'floor-plan.png', size: 890_000, status: 'queued' },
];

export const Default: Story = {};
export const WithFiles: Story = { args: { files } };

export const States: Story = {
  render: (args) => (
    <Stack gap="xl">
      <FileUpload {...args} label="Invalid" isInvalid errorMessage="Add at least one photo." />
      <FileUpload {...args} label="Disabled" isDisabled />
      <FileUpload {...args} label="One file, added" description={undefined} maxFiles={1} files={files.slice(0, 1)} />
    </Stack>
  ),
};

/**
 * `orientation`: a row for a wide form; picture, words and button stacked and centred for a narrow
 * column or a tall drop area. `auto`, the default, stacks when the area is narrow or taller than wide.
 */
export const Orientation: Story = {
  render: (args) => (
    <Stack gap="xl">
      <FileUpload {...args} orientation="horizontal" label="Horizontal" description="Delivery notes as PDF, up to 10 MB each." accept={['application/pdf']} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 11rem), 1fr))', gap: 'var(--able-space-lg)' }}>
        <FileUpload {...args} orientation="vertical" label="Vertical" description="One photo of the rating plate." maxFiles={1} />
        <FileUpload {...args} label="Auto, in a narrow column" description="JPG or PNG, up to 10 MB each." />
        {/* Wide enough for a row, but taller than it is wide: auto stacks. */}
        <div style={{ display: 'grid', gridColumn: '1 / -1', blockSize: '32rem' }}>
          <FileUpload {...args} label="Auto, in a tall area" description="Drawings and photos for the site survey." />
        </div>
      </div>
    </Stack>
  ),
};

/** Another language: sizes, percentages and lists follow the locale, words come from `strings` or a MessagesProvider. */
export const Translated: Story = {
  render: (args) => (
    <I18nProvider locale="de-DE">
      <div lang="de">
        <FileUpload
          {...args}
          label="Fotos des Schadens"
          description="JPG oder PNG, je höchstens 10 MB."
          files={files.map((file) => ({ ...file, error: undefined }))}
          strings={{
            chooseMany: 'Dateien auswählen', dropMany: 'oder hierher ziehen', dropManyAbove: 'Dateien hierher ziehen', list: 'Dateien',
            done: (size) => `Hochgeladen, ${size}`, waiting: (size) => `Wartet, ${size}`,
            uploading: (size, percent) => `Wird hochgeladen, ${percent ? `${percent} von ` : ''}${size}`, progress: (name) => `${name} wird hochgeladen`,
            wrongType: (name, types) => `${name} ist nicht ${types}.`, unknownError: 'Nicht hochgeladen. Versuchen Sie es noch einmal.',
            retry: (name) => `Noch einmal: ${name}`, cancel: (name) => `${name} abbrechen`, remove: (name) => `${name} entfernen`,
          }}
        />
      </div>
    </I18nProvider>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Hochgeladen, 2,4 MB')).toBeVisible();
    await expect(canvas.getByText(/^Nicht hochgeladen\./)).toBeVisible();
    await userEvent.upload(canvasElement.querySelector<HTMLInputElement>('input[type="file"]')!, new File(['x'], 'handbuch.pdf', { type: 'application/pdf' }), { applyAccept: false });
    await expect((await canvas.findAllByText('handbuch.pdf ist nicht JPG oder PNG.'))[0]).toBeVisible();
  },
};

let attempts = 0;

function Live() {
  const uploads = useFileUpload({
    upload: async (file, { onProgress, signal }) => {
      attempts += 1;
      for (let percent = 0; percent <= 100; percent += 25) {
        await new Promise((resolve) => setTimeout(resolve, 60));
        if (signal.aborted) return;
        onProgress(percent);
        if (file.name.startsWith('motor') && attempts === 2 && percent >= 50) throw new Error('The connection dropped. Try again.');
      }
    },
  });
  return (
    <FileUpload {...uploads} label="Photos of the fault" description="JPG or PNG, up to 1 MB each." accept={['image/jpeg', 'image/png']} maxSize={1_000_000} maxFiles={3} />
  );
}

/** Working uploads: the second file fails once so there is something to retry. */
export const Working: Story = { render: () => <Live /> };

const photo = (name: string, type = 'image/jpeg', size = 2000) => new File([new Uint8Array(size)], name, { type });

/** Journey: refuse the wrong kind of file, recover a failed upload, and remove one, keeping focus throughout. */
export const RecoverAFailedUpload: Story = {
  ...Working,
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    attempts = 0;
    const canvas = within(canvasElement);
    const picker = canvasElement.querySelector<HTMLInputElement>('input[type="file"]')!;
    const status = canvas.getByRole('status');
    await userEvent.tab();
    const choose = canvas.getByRole('button', { name: 'Choose files' });
    await expect(choose).toHaveFocus();
    await expect(choose).toHaveAccessibleDescription('JPG or PNG, up to 1 MB each.');

    await userEvent.upload(picker, photo('manual.pdf', 'application/pdf'), { applyAccept: false });
    await expect(canvas.getAllByText('manual.pdf is not JPG or PNG.')[0]).toBeVisible();

    await userEvent.upload(picker, [photo('panel.jpg'), photo('motor.jpg')]);
    const retry = await canvas.findByRole('button', { name: 'Try again: motor.jpg' }, { timeout: 3000 });
    await waitFor(() => expect(status).toHaveTextContent('motor.jpg failed. The connection dropped. Try again.'));
    retry.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(status).toHaveTextContent('motor.jpg uploaded'), { timeout: 3000 });
    const remove = canvas.getByRole('button', { name: 'Remove motor.jpg' });
    await expect(remove).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Remove panel.jpg' })).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(choose).toHaveFocus());
    await expect(canvas.queryByRole('list')).not.toBeInTheDocument();
  },
};
