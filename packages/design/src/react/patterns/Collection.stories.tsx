import { Workspace, controls } from './Workspace';
export default {
  title: 'Patterns/Collection',
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { state: 'Ready' },
  argTypes: controls,
};
export const Default = { render: ({ state }: { state: string }) => <Workspace page="Collection" state={state} /> };
