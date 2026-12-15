import type { Meta, StoryObj } from '@storybook/react-vite';
import { Artwork } from '../media/Artwork';
import { MediaFrame } from '../media/MediaFrame';
import { Tilt } from './Tilt';

const meta = {
  title: 'Marketing/Motion/Tilt',
  component: Tilt,
  args: { max: 3 },
} satisfies Meta<typeof Tilt>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Move the mouse over the picture. It leans in kits with depth and stays
 * flat in technical kits, where there is no shadow to make a lean read as
 * anything but a mistake.
 */
export const Default: Story = {
  render: (args) => (
    <Tilt {...args} style={{ inlineSize: 'min(100%, 30rem)' }}>
      <MediaFrame chrome="window" title="This week" ratio="16 / 10" elevation="floating" label="The week view">
        <Artwork kind="dashboard" fill />
      </MediaFrame>
    </Tilt>
  ),
};
