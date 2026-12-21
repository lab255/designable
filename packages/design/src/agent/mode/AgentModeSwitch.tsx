'use client';

import { useState, type ComponentPropsWithRef } from 'react';
import { useLocale } from 'react-aria-components';
import { AlertDialog, cx, MenuButton, MenuItem, Segment, SegmentedControl, TextMorph, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentMode } from '../core/types';

export interface AgentModeSwitchProps extends ComponentPropsWithRef<'div'> {
  modes?: readonly AgentMode[];
  strings?: Strings<'agentMode'>;
}

export function useModeDetails(strings?: Strings<'agentMode'>) {
  const { store, tools } = useAgent();
  const m = useMessages('agentMode', strings);
  const { locale } = useLocale();
  const list = new Intl.ListFormat(locale);
  const names = (risk: string) => list.format(tools.filter(t => t.effect === 'write' && t.risk === risk &&
    (risk !== 'reversible' || t.undo)).map(t => t.title));
  const automatic = names('reversible');
  const scopes = list.format(store.options.policy?.auto?.scopes ?? []);
  const asks = names('consequential');
  return { ask: m.explain, assist: store.options.purpose === 'machine' ? m.machine : m.assistDetail,
    auto: [automatic && scopes ? m.automatic(automatic, scopes) : m.limited, asks && m.always(asks)].filter(Boolean).join(' ') };
}

// The switch may unmount between approvals when the pane closes.
const accepted = new WeakMap<object, object>();

/** Choose the default for future calls. Auto requires explicit confirmation once per conversation. */
export function AgentModeSwitch({ modes, strings, className, ...rest }: AgentModeSwitchProps) {
  const { mode, setMode, name, store, modes: available, messages } = useAgent();
  const m = useMessages('agentMode', strings);
  const details = useModeDetails(strings);
  const [confirm, setConfirm] = useState(false);
  const choices = available.filter(v => v === mode || !modes || modes.includes(v));
  const choose = (v: AgentMode) => {
    const notice = accepted.get(store);
    if (v === 'auto' && (!notice || !messages.some(msg => msg === notice))) setConfirm(true);
    else setMode(v);
  };
  return <div {...rest} className={cx('able-AgentModeSwitch', className)}>
    {choices.length === 1 ? <span>{store.options.policy?.blocked ?? m[mode]}</span> : <>
      <MenuButton size="small" variant="ghost" className="able-AgentModeSwitch-menu"
        label={<TextMorph reserve={choices.map(v => m[v])}>{m[mode]}</TextMorph>}
        menuProps={{ 'aria-label': m.label, selectionMode: 'single', selectedKeys: [mode] }} onAction={v => choose(v as AgentMode)}>
        {choices.map(v => <MenuItem key={v} id={v} description={details[v]}>{m[v]}</MenuItem>)}
      </MenuButton>
      <SegmentedControl size="small" aria-label={m.label} value={mode} onChange={v => choose(v as AgentMode)}>
        {choices.map(v => <Segment key={v} value={v} aria-description={details[v]}>{m[v]}</Segment>)}
      </SegmentedControl>
    </>}
    {confirm && choices.includes('auto') && <AlertDialog isOpen onOpenChange={setConfirm} title={m.confirm(name)}
      description={details.auto + ' ' + m.control} actions={[{ role: 'cancel', label: m.cancel }, {
        role: 'default', label: m.enable, onPress: () => {
          setMode('auto');
          const notice = store.getSnapshot().messages.findLast(msg => msg.role === 'notice');
          if (notice) accepted.set(store, notice);
        },
      }]} />}
  </div>;
}
