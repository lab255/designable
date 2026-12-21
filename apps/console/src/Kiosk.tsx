'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Icon, Stack, Surface, TextField } from '@able.online/design/react';
import { ArmedAction, NumericKeypad } from '@able.online/design/machine';
import { AgentProvider, SuggestedPrompts, useAgent } from '@able.online/design/agent';
import { locker, findDoor } from './assistant';
import { focusTitle, go } from './navigation';

const routes = ['/kiosk', '/kiosk/code', '/kiosk/locker', '/kiosk/collect', '/kiosk/receipt', '/kiosk/help', '/kiosk/retry'];
const titles = ['Collect a parcel', 'Enter your code', 'Locker B12', 'Take your parcel', 'Parcel collected', 'Need a hand?', 'Door did not open'];
const instructions = [
  'Have the six-digit code from your pickup message ready.',
  'Type or tap the six digits in your pickup message.',
  'Stand clear of the fourth door down on the right, then arm and open B12.',
  'Remove your parcel from B12 and close the door firmly.',
  'Keep the receipt number in case you need to contact us.',
  'For a missing code or a stuck door, call the North Quay desk.',
  'Your parcel is still in B12. Try opening it again or choose Help.',
];
const occupied = [2, 3, 5, 7, 8, 11, 12, 14];
const symbols = { Available: 'inbox', 'In use': 'lock', Yours: 'package' } as const;

function HelpSession({ access }: { access: number }) {
  const [adapter] = useState(locker);
  return <AgentProvider adapter={adapter} tools={[findDoor(access)]} modes={['ask']}><LockerHelp /></AgentProvider>;
}

function LockerHelp() {
  const { messages, marks, targetAttributes } = useAgent();
  const answer = messages.findLast(m => m.role === 'agent')?.text;

  return <Stack>
    <SuggestedPrompts prompts={['Which door is mine?']} />
    <p role="status" className="door-answer">{answer}</p>
    <Lockers highlight={marks.has('bank/B12')} assisted={targetAttributes} />
  </Stack>;
}

function Lockers({ highlight, assisted }: { highlight: boolean; assisted?: ReturnType<typeof useAgent>['targetAttributes'] }) {
  const states = Object.keys(symbols) as (keyof typeof symbols)[];
  return <figure className="bank" aria-label="Bank B door map">
    <div className="lockers">
      {Array.from({ length: 15 }, (_, i) => {
        const door = i + 1;
        const state = highlight && door === 12 ? 'Yours' : occupied.includes(door) ? 'In use' : 'Available';
        return <div key={door} data-state={state} {...(state === 'Yours' && assisted?.('bank/B12'))}>
          B{door}<Icon name={symbols[state]} label={state} />
        </div>;
      })}
    </div>
    <figcaption>{states.filter(s => highlight || s !== 'Yours').map(s =>
      <span key={s}><Icon name={symbols[s]} />{s}</span>)}</figcaption>
  </figure>;
}

export function Kiosk({ path }: { path: string }) {
  const [code, enter] = useState('');
  const [error, fail] = useState('');
  const [message, say] = useState('');
  const [warning, warn] = useState(false);
  const [called, call] = useState(false);
  const [from, remember] = useState(0);
  const [access, grant] = useState(1);
  const deadline = useRef(0);
  const requested = Math.max(0, routes.indexOf(path));
  const step = requested === 5 || (requested === 6 && access === 3) || requested <= access ? requested : 1;
  const progress = Math.min(3, (step === 5 ? from : step) + 1);
  const title = warning ? 'Still there?' : step === 5 && called ? 'Help is on the way' : titles[step];
  const visit = (index: number) => { say(''); go(routes[index]!, true); };
  function reset(message: string) {
    grant(1); enter(''); fail(''); call(false); remember(0); warn(false);
    visit(0); say(message);
  }
  function extend() {
    deadline.current = Date.now() + 120000;
    warn(false);
    say('Two more minutes added.');
  }
  useLayoutEffect(() => {
    document.title = title + ' · North Quay · Parcel Room';
    if (warning) document.querySelector<HTMLButtonElement>('.primary')?.focus();
    else focusTitle();
  }, [title, warning]);
  useEffect(() => {
    if (requested !== step) visit(step);
    if (!step) return;
    deadline.current = Date.now() + 120000;
    function activity() {
      if (Date.now() < deadline.current - 30000) deadline.current = Date.now() + 120000;
    }
    const timer = setInterval(() => {
      if (Date.now() >= deadline.current) reset('Session ended. Your code has been cleared.');
      else if (Date.now() >= deadline.current - 30000) warn(true);
    }, 500);
    window.addEventListener('keydown', activity);
    window.addEventListener('pointerdown', activity);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', activity);
      window.removeEventListener('pointerdown', activity);
    };
  }, [requested, step]);
  function change(value: string) {
    enter(value.replace(/\D/g, '').slice(0, 6)); fail(''); say('');
  }
  function check() {
    if (code !== '481206') {
      fail(code.length < 6 ? 'Enter all six digits.' : 'Code not found. Check your message and try again.');
      document.querySelector('input')?.select();
      return;
    }
    grant(2); visit(2);
  }
  const back = () => {
    if (step === 5) visit(from);
    else if (step === 1) reset('');
    else visit(1);
  };
  const actions = [
    { label: 'Start pickup', run: () => visit(1) },
    { label: 'Continue', run: check },
    null,
    { label: 'I closed the door', run: () => { grant(4); visit(4); } },
    { label: 'Finish', run: () => reset('') },
    called ? { label: 'Return to pickup', run: back } : { label: 'Call attendant', run: () => { call(true); say('Attendant notified. Please wait by bank B.'); } },
  ];
  const action = warning ? { label: 'Extend time', run: extend } : actions[step];
  return <div className="guest" role={warning ? 'dialog' : undefined} aria-labelledby={warning ? 'task' : undefined}
    aria-describedby={warning ? 'instruction' : undefined} onKeyDown={e => { if (warning && e.key === 'Escape') extend(); }}>
    <header>
      <strong className="brand"><Icon name="package" />Parcel Room</strong>
      <span>North Quay · Bank B</span>
    </header>
    <main tabIndex={-1}>
      <div className="wizard">
        <Stack gap="lg">
          <div className="progress" aria-current="step">
            Step {progress} of 3
            {[1,2,3].map(n => <span key={n} data-filled={n <= progress} />)}
          </div>
          <h1 id="task" tabIndex={-1}>{title}</h1>
          {(warning || step !== 5 || !called) && <p id="instruction">{warning ? 'Your session ends after two minutes of inactivity. Choose Extend time within 30 seconds to keep your progress.'
            : instructions[step]}</p>}
          {!warning && step === 1 && <form onSubmit={e => { e.preventDefault(); check(); }}>
            <TextField label="Pickup code" inputMode="numeric" autoComplete="off" value={code} onChange={change}
              description="Demo code · 481206" isInvalid={!!error} errorMessage={error} validationBehavior="aria" />
          </form>}
          {!warning && step === 3 && <Button onPress={() => visit(6)}>Door did not open</Button>}
          {!warning && step === 4 && <Surface className="receipt"><strong>Receipt NQ-0418</strong><p>One parcel · Locker B12</p></Surface>}
          <p role="status">{!warning && (step === 5 && called ? 'Attendant notified. Please wait by bank B.' : message)}</p>
          {!warning && error && step === 1 && <span className="able-visually-hidden" role="alert">{error}</span>}
        </Stack>
        {warning || step === 4 ? <div className="seal"><Icon name={warning ? 'clock' : 'check'} /></div> :
          step === 1 ? <Surface className="pad">
            <NumericKeypad layout="code" codeLength={6} keysOnly value={code} onChange={change} />
          </Surface> : step === 5 && !called && access >= 2 && access < 4
            ? <HelpSession access={access} />
            : <Lockers highlight={step === 2 || step === 3 || step === 6} />}
      </div>
    </main>
    <nav aria-label="Pickup controls">
      {!warning && ([1,2].includes(step) || (step === 5 && !called)) && <Button className="back" variant="ghost" onPress={back}>Back</Button>}
      {step > 0 && step !== 4 && <Button className="cancel" variant="ghost" onPress={() => reset('Pickup session closed. Your code has been cleared.')}>Cancel</Button>}
      {!warning && step !== 5 && <Button className="help" variant="ghost" onPress={() => {
        remember(step); visit(5);
      }}>Help</Button>}
      {action ? <Button key={action.label} className="primary" variant="solid" size="large" onPress={action.run}>{action.label}</Button>
        : <ArmedAction className="primary" label="Open B12" timeoutMs={30000}
            onAction={() => { grant(3); enter(''); visit(3); }} />}
    </nav>
  </div>;
}
