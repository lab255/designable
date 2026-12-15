import { Workspace, controls } from './Workspace';
export default {
  title: 'Patterns/Settings form',
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { state: 'Ready' },
  argTypes: controls,
};
export const Default = { render: ({ state }: { state: string }) => <Workspace page="Settings" state={state} /> };
