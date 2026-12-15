import { createRoot } from 'react-dom/client';
import { createKit } from '@able.online/design';
import {
  Badge, Button, Cell, Checkbox, Column, DataGrid, DensityRegion, DesignProvider, Icon, Link, ListBox, ListBoxItem, NumberField, RadioGroup, Radio, Row, SearchField, SegmentedControl, Segment,
  Select, Slider, Surface, Switch, Tab, TabList, TabPanel, Table, TableBody, TableHeader, Tabs, Text, TextField,
} from '@able.online/design/react';

// The same markup under every stylesheet order. `?scope=tokens` applies the
// kit's tokens alone; `?bare` leaves the provider out altogether.
const params = new URLSearchParams(location.search);
const kit = createKit({ language: params.get('language') === 'technical' ? 'technical' : 'friendly' });

function Components() {
  return (
    // The type is the app's: in the tokens scope a card or a link takes it.
    <div id="components" style={{ display: 'grid', gap: 16, maxInlineSize: 480, font: params.get('scope') === 'tokens' ? '16px/1.5 sans-serif' : undefined }}>
      <Button variant="solid">Save changes</Button>
      <Button variant="outline" iconStart={<Icon name="search" />}>Find a note</Button>
      <Button variant="soft" size="small">Share</Button>
      <TextField label="Title" description="Shown in the sidebar." defaultValue="Reading list" />
      <SearchField label="Search" />
      <NumberField label="Copies" defaultValue={2} />
      <Select label="Folder" defaultValue="field">
        <ListBoxItem id="field">Field notes</ListBoxItem>
        <ListBoxItem id="archive">Archive</ListBoxItem>
      </Select>
      <Checkbox defaultSelected>Email me a weekly digest</Checkbox>
      <RadioGroup label="Sort by" defaultValue="edited"><Radio value="edited">Last edited</Radio><Radio value="title">Title</Radio></RadioGroup>
      <Switch defaultSelected>Spell check</Switch>
      <Slider label="Text size" defaultValue={40} />
      <SegmentedControl aria-label="View" defaultValue="list"><Segment value="list">List</Segment><Segment value="board">Board</Segment></SegmentedControl>
      <Tabs><TabList aria-label="Panels"><Tab id="notes">Notes</Tab><Tab id="links">Links</Tab></TabList><TabPanel id="notes">Nothing pinned.</TabPanel><TabPanel id="links">No links.</TabPanel></Tabs>
      <ListBox aria-label="Recent" selectionMode="single" defaultSelectedKeys={['a']}><ListBoxItem id="a">Tide tables</ListBoxItem><ListBoxItem id="b">Seed order</ListBoxItem></ListBox>
      <Surface><Text>Synced a minute ago.</Text> <Badge>3</Badge> <Link href="#log">View the log</Link></Surface>
    </div>
  );
}

const notes = [{ id: 'a', title: 'Tide tables', words: 420 }, { id: 'b', title: 'Seed order', words: 96 }];

/** Their cells have no class of Able's, so they are the first to lose the reset. */
function Tables() {
  return (
    <div id="tables" style={{ display: 'grid', gap: 16, inlineSize: 800 }}>
      <Table aria-label="Notes" selectionMode="single">
        <TableHeader><Column isRowHeader>Title</Column><Column align="end">Words</Column></TableHeader>
        <TableBody items={notes}>{(note) => <Row id={note.id}><Cell>{note.title}</Cell><Cell>{note.words}</Cell></Row>}</TableBody>
      </Table>
      <DataGrid label="All notes" rows={notes} columns={[{ id: 'title', label: 'Title', value: (note) => note.title }, { id: 'words', label: 'Words', numeric: true, value: (note) => note.words }]} />
    </div>
  );
}

/** Elements the app wrote itself, some of them with utilities. */
function App() {
  return (
    <div id="app">
      <button className="px-4 border" data-testid="bare-button">Bare button</button>
      <h2 data-testid="heading">Heading</h2>
      <p data-testid="paragraph">A paragraph with <a href="#x" data-testid="anchor">a link</a>.</p>
      <ul data-testid="list"><li>One</li></ul>
      <h3 className="mt-6 text-2xl" data-testid="styled-heading">Styled heading</h3>
      <Button variant="outline" data-testid="able-button">Plain</Button>
      <Button variant="solid" className="px-12 text-red-600 after:bg-amber-300 rounded-none" data-testid="able-utility">Utilities</Button>
      <DensityRegion density="compact" data-testid="compact"><Button variant="outline">Compact</Button></DensityRegion>
    </div>
  );
}

const content = params.has('bare') ? <App /> : <DesignProvider kit={kit} scheme="light" scope={params.get('scope') === 'tokens' ? 'tokens' : 'kit'}><App /><Components /><Tables /></DesignProvider>;
createRoot(document.getElementById('root')!).render(content);
