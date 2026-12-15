import type { ReactNode } from 'react';
import { Link } from '@able.online/design/react';
import { Callout } from '@able.online/design/marketing';
import { Code } from '@/components/Article';

export interface Doc {
  slug: string;
  group: string;
  title: string;
  summary: string;
  updated: [iso: string, text: string];
  sections: Array<{ id: string; title: string; body: ReactNode }>;
}

export const docs: Doc[] = [
  {
    slug: 'first-tag',
    group: 'Start here',
    title: 'Place your first tag',
    summary: 'From the box to a first reading in about three minutes.',
    updated: ['2026-11-18', '18 November 2026'],
    sections: [
      {
        id: 'before',
        title: 'Before you start',
        body: (
          <>
            <p>You need a tag, the phone you will use for alerts, and a name for the unit. Use the name people say out loud. “Vaccine fridge 2” is better than “FR-HS-0002” at four in the morning.</p>
            <p>A tag is calibrated before it leaves us. There is nothing to set up on the tag itself.</p>
          </>
        ),
      },
      {
        id: 'wake',
        title: 'Wake the tag',
        body: (
          <>
            <p>Pull the paper tab from the back. The window shows a temperature within ten seconds, and the light blinks once for each reading it sends.</p>
            <ol>
              <li>Open the Tarnwell app and choose <strong>Add a unit</strong>.</li>
              <li>Hold the phone against the window until it buzzes.</li>
              <li>Name the unit and pick what is stored in it. This sets the limits: 2 to 8 °C for vaccines, for example.</li>
            </ol>
          </>
        ),
      },
      {
        id: 'place',
        title: 'Choose the spot',
        body: (
          <>
            <p>Put the tag where the stock is, not where there is room. The middle of the middle shelf is right for most fridges.</p>
            <ul>
              <li>Keep it a hand’s width from the fan and the back wall, which run colder than the stock.</li>
              <li>Keep it off the door, which runs warmer.</li>
              <li>In a cold room, use one tag for each bay and one by the door.</li>
            </ul>
            <Callout title="Leave it an hour">
              <p>A tag straight from the box is at room temperature. Alerts stay off for the first hour so that it can settle.</p>
            </Callout>
          </>
        ),
      },
      {
        id: 'check',
        title: 'Check that it can reach us',
        body: (
          <>
            <p>Close the door and wait for two readings. If the app shows <strong>Live</strong>, you are finished. If it shows <strong>Held</strong>, the tag is reading but cannot get through the door; move it one shelf towards the hinge and try again.</p>
            <p>Next, decide <Link href="/docs/alerts">who should hear about a problem</Link>.</p>
          </>
        ),
      },
    ],
  },
  {
    slug: 'alerts',
    group: 'Every day',
    title: 'How alerts decide',
    summary: 'What counts as a problem, who hears about it, and when.',
    updated: ['2026-12-02', '2 December 2026'],
    sections: [
      {
        id: 'early',
        title: 'Early, not often',
        body: (
          <>
            <p>A simple alarm goes off when a limit is crossed. By then the stock is already warm. Tarnwell watches the slope instead: if the reading is on course to cross a limit within the hour, and it is not behaving as this unit usually does, it says so and tells you how long is left.</p>
            <p>In the first week a tag learns the unit’s habits: how far the compressor swings, and what a delivery looks like. Until then it uses the limit alone.</p>
          </>
        ),
      },
      {
        id: 'ladder',
        title: 'Who is told',
        body: (
          <>
            <p>Every site has an order. The first person gets a notification at once. If nobody answers within ten minutes, the next person gets a phone call, and so on to the end of the list.</p>
            <p>Anyone can stop the sequence by pressing <strong>I’m on it</strong>. Their name goes in the record beside the time.</p>
          </>
        ),
      },
      {
        id: 'quiet',
        title: 'Quiet times',
        body: (
          <>
            <p>Mark a delivery or a defrost as planned and Tarnwell waits. It still records every reading, and it still speaks up if the stock itself crosses a limit.</p>
            <Callout title="Limits always win">
              <p>No quiet time, holiday or setting can silence a crossed limit. It is the one thing you cannot turn off.</p>
            </Callout>
          </>
        ),
      },
      {
        id: 'after',
        title: 'Afterwards',
        body: <p>When the unit is back in range, the person who answered is asked one question: what was it? A few words are enough. They become the explanation in your <Link href="/docs/records">temperature record</Link>.</p>,
      },
    ],
  },
  {
    slug: 'records',
    group: 'Every day',
    title: 'What is in a record',
    summary: 'The monthly document, line by line, and how to export it.',
    updated: ['2026-10-29', '29 October 2026'],
    sections: [
      {
        id: 'contents-of-record',
        title: 'What it contains',
        body: (
          <>
            <p>One record covers one unit for one calendar month. It is ready on the first of the next.</p>
            <ul>
              <li>Every reading, with the time it was taken.</li>
              <li>The lowest, highest and mean temperature for each day.</li>
              <li>Each excursion: how long, how far, who answered and what they found.</li>
              <li>The certificate number of the sensor that took the readings.</li>
            </ul>
          </>
        ),
      },
      {
        id: 'gaps',
        title: 'If readings are missing',
        body: <p>A gap is shown as a gap. We never draw a line across it or estimate a value. If the tag was only out of contact, the readings arrive later and fill their place, marked with the time they were received.</p>,
      },
      {
        id: 'export',
        title: 'Exporting',
        body: (
          <>
            <p>Open <strong>Records</strong>, choose units and months, and press <strong>Export</strong>. You get one PDF for people and one CSV for spreadsheets. Both carry a checksum, so anyone can confirm that nothing was changed afterwards.</p>
            <p>To collect readings as they happen, use the <Link href="/docs/readings-api">readings API</Link>.</p>
          </>
        ),
      },
    ],
  },
  {
    slug: 'calibration',
    group: 'Every day',
    title: 'Calibration',
    summary: 'How a tag is certified, how long that lasts and how to renew it.',
    updated: ['2026-09-10', '10 September 2026'],
    sections: [
      {
        id: 'certificate',
        title: 'The certificate',
        body: <p>Each tag is compared with a reference thermometer at −20, 5 and 25 °C before it ships. The certificate lists the difference found at each point and the uncertainty of the comparison. Find it under <strong>Unit</strong>, then <strong>Sensor</strong>.</p>,
      },
      {
        id: 'renewing',
        title: 'Renewing it',
        body: (
          <>
            <p>A certificate is good for twelve months. A month before it runs out we post a freshly calibrated tag with a return envelope.</p>
            <ol>
              <li>Put the new tag beside the old one.</li>
              <li>In the app, choose <strong>Replace tag</strong> and hold the phone against the new window.</li>
              <li>Post the old one back.</li>
            </ol>
            <p>The unit keeps its name, its limits and its history. The record notes the change of sensor.</p>
          </>
        ),
      },
      {
        id: 'checking',
        title: 'Checking one yourself',
        body: <p>Fill a glass with crushed ice and a little water, seal the tag in a bag and stand it in the middle. After twenty minutes it should read between −0.2 and 0.2 °C. If it does not, write to us and we will replace it.</p>,
      },
    ],
  },
  {
    slug: 'readings-api',
    group: 'Build with it',
    title: 'Readings API',
    summary: 'Fetch readings over HTTP, or have them sent to you.',
    updated: ['2026-12-04', '4 December 2026'],
    sections: [
      {
        id: 'keys',
        title: 'Get a key',
        body: (
          <>
            <p>Create a key under <strong>Settings</strong>, then <strong>API</strong>. A key belongs to one site and can only read. Keep it on your server: anyone who has it can see your readings.</p>
            <Code language="Shell" title="The latest reading">{`# The last reading from one unit
curl https://api.tarnwell.example/v1/units/0417/latest \\
  -H "Authorization: Bearer $TARNWELL_KEY"`}</Code>
          </>
        ),
      },
      {
        id: 'readings',
        title: 'Read a range',
        body: (
          <>
            <p>Ask for any window of up to 31 days. Times are in UTC. Results are in the order the readings were taken, oldest first.</p>
            <Code language="Shell" title="A range of readings">{`curl -G https://api.tarnwell.example/v1/units/0417/readings \\
  -H "Authorization: Bearer $TARNWELL_KEY" \\
  -d from=2026-12-08T06:00Z \\
  -d to=2026-12-08T14:10Z`}</Code>
            <Code language="JSON" title="The response">{`{
  "unit": "0417",
  "limits": { "low": 2.0, "high": 8.0 },
  "readings": [
    { "at": "2026-12-08T14:05Z", "celsius": 6.0, "state": "warming" },
    { "at": "2026-12-08T14:10Z", "celsius": 6.4, "state": "warming" }
  ],
  "next": null
}`}</Code>
            <p>A reading that was held on the tag also has a <code>received</code> time. If there are more results, <code>next</code> is the address of the following page.</p>
          </>
        ),
      },
      {
        id: 'webhooks',
        title: 'Be told instead',
        body: (
          <>
            <p>Give us an address and we will post to it when a unit changes state. Each request is signed. Compare the signature before you trust the body, and answer with any 2xx status within five seconds.</p>
            <p>If we cannot reach you, we try again for 24 hours, waiting longer each time.</p>
          </>
        ),
      },
      {
        id: 'limits',
        title: 'Limits and errors',
        body: (
          <ul>
            <li><code>401</code>: the key is missing or has been revoked.</li>
            <li><code>404</code>: the unit does not belong to the key’s site.</li>
            <li><code>429</code>: more than 120 requests in a minute. The <code>Retry-After</code> header says when to continue.</li>
          </ul>
        ),
      },
    ],
  },
];

export const groups = [...new Set(docs.map((doc) => doc.group))].map((name) => ({ name, docs: docs.filter((doc) => doc.group === name) }));
