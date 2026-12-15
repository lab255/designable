import { Workspace, controls } from './Workspace';
export default {
  title: 'Patterns/Overview',
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { state: 'Ready' },
  argTypes: controls,
};
export const Default = { render: ({ state }: { state: string }) => <Workspace page="Overview" state={state} /> };
