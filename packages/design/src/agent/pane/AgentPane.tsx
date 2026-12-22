'use client';

import {
  useCallback, useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { useLandmark } from 'react-aria/useLandmark';
import {
  Button, cx, Icon, Menu, MenuItem, MenuTrigger, Popover, Sheet, Text, useKit, useMessages, type Strings,
} from '../../react';
import { useMediaQuery } from '../../react/calendar/useMediaQuery';
import { useMergedRef } from '../../react/useMergedRef';
import { useAgent, useAgentPane } from '../core/AgentProvider';
import { Dialog } from 'react-aria-components';
import { usePaneVisibility } from './visibility';
import { useAnnouncements } from '../dock/useAnnouncements';
import { AgentDock, StatusLine } from '../dock/AgentDock';
import { RequestedCall } from '../call/AgentCallGroup';
import { active, requestTitle, requests } from '../call/requests';
import { AgentSessionBar } from '../session/AgentSessionBar';
import { AgentPermissions } from '../mode/AgentPermissions';
import { useModeDetails } from '../mode/AgentModeSwitch';
import { ComposerView, useAgentDraft, type AgentComposerProps } from '../composer/AgentComposer';
import { SuggestedPrompts, type SuggestedPrompt } from '../prompts/SuggestedPrompts';
import { AgentThread, type AgentThreadProps } from '../thread/AgentThread';

export interface AgentPaneProps extends Omit<ComponentPropsWithRef<'aside'>, 'children'>,
  Pick<AgentThreadProps, 'renderText'> {
  label?: string;
  placement?: 'dock' | 'sheet' | 'concierge' | 'region';
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?(open: boolean): void;
  prompts?: readonly SuggestedPrompt[];
  emptyState?: ReactNode;
  shortcut?: boolean | { key?: string };
  strings?: Strings<'agentPane'>;
  composer?: AgentComposerProps;
  /** Translated explanation when the assistant cannot be used here. */
  unavailable?: string;
  /** Start a new host session. By default the pane starts a fresh view and keeps the session history in the store. */
  onNewConversation?(): void;
}

function Landmark({ ref, label, onFocusCapture, ...props }: ComponentPropsWithRef<'aside'> & { label: string }) {
  const element = useRef<HTMLElement>(null);
  const last = useRef<HTMLElement>(null);
  const focus = useCallback(() => {
    const node = element.current;
    const previous = last.current;
    if (previous && node?.contains(previous) && previous.getClientRects().length) previous.focus();
    else focusInput(node);
  }, []);
  const { landmarkProps } = useLandmark({ role: 'complementary', 'aria-label': label, focus }, element);
  return <aside {...landmarkProps} {...props} ref={useMergedRef(element, ref)} onFocusCapture={event => {
    last.current = event.target;
    onFocusCapture?.(event);
  }} />;
}

function focusInput(node: HTMLElement | null) {
  const panel = node?.querySelector('.able-AgentDock-request');
  const request = panel?.querySelector<HTMLElement>('[data-agent-row]') ?? panel?.querySelector<HTMLElement>('h3');
  const input = node?.querySelector<HTMLElement>('.able-AgentComposer-local:not([inert]) textarea:enabled') ??
    node?.querySelector<HTMLElement>('.able-AgentComposer-local:not([inert]) button:enabled');
  (request ?? input ?? node?.querySelector<HTMLElement>('button:enabled'))?.focus();
}

const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

/**
 * The assistant beside the console. Supply a bounded parent for dock and region.
 * Pair with AgentLauncher to reopen it. Sheet reveals keep unsent drafts intact.
 */
export function AgentPane({ placement, label, isOpen, defaultOpen, onOpenChange, prompts, emptyState, shortcut,
  strings, composer = {}, unavailable, onNewConversation, renderText, className, ref, onKeyDown, ...rest }: AgentPaneProps) {
  const m = useMessages('agentPane', strings);
  const permissions = useMessages('agentPermissions');
  const dock = useMessages('agentDock');
  const calls = useMessages('agentCall');
  const modes = useMessages('agentMode');
  const details = useModeDetails();
  const state = useAgent();
  const { name, status, session, sessions, messages, store } = state;
  const machine = useKit().purpose === 'machine';
  const phone = useMediaQuery('(width < 30rem)');
  const narrow = useMediaQuery('(width < 45rem)');
  const mode = machine ? 'region' : placement ?? (narrow ? 'sheet' : 'dock');
  const sheet = mode === 'sheet';
  const [own, setOwn] = useState(defaultOpen);
  const open = isOpen ?? own ?? mode === 'dock';
  const [peek, setPeek] = useState(false);
  const [showPermissions, setShowPermissions] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [requested, setRequested] = useState<{ id: string }>();
  const current = sessions.find(s => s.id === selected) ?? session;
  const draft = useAgentDraft(composer);
  const node = useRef<HTMLElement>(null);
  const merged = useMergedRef(node, ref);
  const menu = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const previous = useRef(open);
  const title = label ?? name;
  const questions = prompts ?? composer.prompts ?? [];
  const collapsed = sheet && peek;
  const groups = requests(state, machine);
  const batch = groups.find(g => g.some(c => c.id === requested?.id)) ??
    groups.find(g => g[0]?.sessionId === selected) ?? groups[0];
  const ids = batch?.map(c => c.id) ?? [];
  const quick = batch?.every(c => c.status === 'awaiting' && c.risk === 'reversible' && !store.requiresConfirmation(c.id));
  const visible = messages.filter(msg => msg.sessionId === current.id ||
    current === session && !sessions.some(s => s.id === msg.sessionId));

  function toggle(next: boolean) {
    setPeek(false);
    setOwn(next);
    onOpenChange?.(next);
  }
  useLayoutEffect(() => {
    if (previous.current && !open) {
      setPeek(false);
      setShowPermissions(false);
      const back = trigger.current ?? store.consoleFocus;
      requestAnimationFrame(() => { if (back?.isConnected) back.focus(); });
    }
    if (!previous.current && open) focusInput(node.current);
    previous.current = open;
  }, [open, store]);

  async function beforeShow() {
    if (!sheet || !open || collapsed) return;
    flushSync(() => setPeek(true));
    await nextFrame();
  }

  function reveal(callId?: string) {
    if (!open) {
      trigger.current = document.activeElement?.closest<HTMLElement>('.able-AgentLauncher button') ?? store.consoleFocus ?? null;
      toggle(true);
    }
    setPeek(false);
    const id = callId ?? batch?.[0]?.id;
    setRequested(id ? { id } : undefined);
    if (id) setSelected(store.call(id)?.sessionId ?? session.id);
    requestAnimationFrame(() => {
      const root = node.current;
      const row = id && Array.from(root?.querySelectorAll<HTMLElement>('[data-agent-row],[data-agent-outcome]') ?? [])
        .find(element => element.dataset.agentRow === id || element.dataset.agentOutcome === id);
      if (row) row.focus();
      else focusInput(root);
    });
  }
  useAgentPane({ element: () => node.current, open: reveal, beforeShow, shortcut: !machine && shortcut });

  usePaneVisibility(store, open);

  function start() {
    if (onNewConversation) onNewConversation();
    else store.newConversation();
    draft.setText('');
    draft.attachments.forEach(file => draft.files.onRemove(file.id));
    setSelected(session.id);
    reveal();
  }

  const live = useAnnouncements(undefined, 'pane');
  if (!open) return live;
  const heading = <span className="able-AgentPane-name"><Icon size="small" name="sparkle" />{title}</span>;
  const pane = <Landmark {...rest} label={title} ref={merged} data-placement={mode}
    data-peek={collapsed || undefined} className={cx('able-AgentPane', className)}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (mode === 'concierge' && event.key === 'Escape' && !event.defaultPrevented) toggle(false);
    }}>
    {live}
    {collapsed ? <>
      <StatusLine compact />
      <div className="able-AgentPane-line">
        {batch && <span>{requestTitle(batch, store, name, calls)}</span>}
        {quick && <Button variant="solid" tone="accent" size="small" isDisabled={store.canApprove(ids) !== true}
          onPress={() => void store.approve(ids)}>{ids.length > 1 ? calls.count(ids.length, store.locale) : calls.approve}</Button>}
        <Button size="small" variant="outline" onPress={() => reveal()}>{dock.review}</Button>
        <Button variant="ghost" size="small" iconOnly aria-label={m.close} onPress={() => toggle(false)}><Icon name="close" /></Button>
      </div>
    </> : <>
      <div className="able-AgentPane-head">
        <div className="able-AgentPane-info">{!sheet && heading}</div>
        {sheet && <Button variant="ghost" size="small" iconOnly aria-label={m.back} onPress={() => {
          const back = store.consoleFocus;
          void beforeShow().then(() => (back?.isConnected ? back : node.current?.querySelector('button'))?.focus());
        }}><Icon name="chevron-down" /></Button>}
        <MenuTrigger>
          <Button ref={menu} variant="ghost" size="small" iconOnly aria-label={m.menu}><Icon name="more" /></Button>
          <Popover placement="bottom end">
            <Menu aria-label={m.menu}>
              <MenuItem isDisabled={active(status) || !!unavailable} onAction={start}>{m.newChat}</MenuItem>
              <MenuItem onAction={() => setShowPermissions(true)}>{permissions.label}</MenuItem>
              <MenuItem onAction={() => toggle(false)}>{m.close}</MenuItem>
            </Menu>
          </Popover>
        </MenuTrigger>
        {showPermissions && <Popover isOpen triggerRef={menu} placement="bottom end" onOpenChange={setShowPermissions}>
          <Dialog aria-label={permissions.label}><AgentPermissions /></Dialog>
        </Popover>}
        {!sheet && <Button variant="ghost" size="small" iconOnly aria-label={m.close} onPress={() => toggle(false)}>
          <Icon name="close" />
        </Button>}
      </div>
      {unavailable ? <div className="able-AgentPane-banner"><Icon name="lock" />{unavailable}</div> : <>
        {sessions.length > 1 && <AgentSessionBar session={current} onSessionChange={id => { setRequested(undefined); setSelected(id); }} />}
        <AgentThread key={current.id} messages={visible} renderText={renderText} emptyState={<>
          {emptyState ?? <div className="able-AgentPane-welcome">
            <Text role="headline">{m.greeting}</Text><Text role="callout" tone="secondary">{m.hint}</Text>
          </div>}
          <Text role="callout" tone="secondary">{store.options.policy?.blocked ?? modes[state.mode] + ' · ' + details[state.mode]}</Text>
          {!draft.promptsOnly && !!questions.length && !current.caller && <SuggestedPrompts prompts={questions} context={draft.visible}
            onSend={() => {
              draft.attachments.forEach(file => draft.files.onRemove(file.id));
              focusInput(node.current);
            }} isDisabled={composer.isDisabled || draft.blocked} />}
        </>} />
        <RequestedCall value={requested}><AgentDock sessionId={selected} /></RequestedCall>
        <div className="able-AgentPane-foot">
          <ComposerView {...composer} session={current} prompts={questions} draft={draft} />
        </div>
      </>}
    </>}
  </Landmark>;
  return sheet && !collapsed ? <Sheet title={heading} edge={phone ? 'bottom' : 'end'} isOpen
    className="able-AgentPane-sheet" closeLabel={m.close} onOpenChange={toggle} restoreFocus={() => null}>
    {pane}
  </Sheet> : pane;
}
