import { createRoot } from 'react-dom/client';
import {
  Button, Checkbox, CheckboxGroup, createKit, DesignProvider, Segment, SegmentedControl, ToggleButton,
} from '@able.online/design/react';

/** Every control that draws in while held, at a press of a whole pixel. */
const params = new URLSearchParams(location.search);
const kit = createKit({
  press: params.has('none') ? 'none' : 'firm',
  relief: params.has('pop') ? 'pop' : 'flat',
  motion: { short: 160 },
});

createRoot(document.getElementById('root')!).render(
  <DesignProvider kit={kit} scheme="light" paint>
    <main className="flex max-w-md flex-col items-start gap-6 p-8">
      <Button variant="outline">Save draft</Button>
      <ToggleButton variant="outline" defaultSelected>Pinned</ToggleButton>
      <SegmentedControl aria-label="Range" defaultValue="day">
        <Segment value="day">Day</Segment>
        <Segment value="week">Week</Segment>
      </SegmentedControl>
      <CheckboxGroup label="Add-ons" variant="card" defaultValue={['sso']}>
        <Checkbox value="audit">Audit log</Checkbox>
        <Checkbox value="sso">Single sign-on</Checkbox>
      </CheckboxGroup>
    </main>
  </DesignProvider>,
);
