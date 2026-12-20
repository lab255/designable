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
import { isPendingChange } from '../core/store';
import { AgentActivity } from '../activity/AgentActivity';
import { ProposalCard } from '../proposal/ProposalCard';
import { ComposerView, useAgentDraft, type AgentComposerProps } from '../composer/AgentComposer';
import { SuggestedPrompts, type SuggestedPrompt } from '../prompts/SuggestedPrompts';
import { AgentStatus, isWorking } from '../status/AgentStatus';
import { plainText } from '../streaming/markdown';
import { AgentThread, type AgentThreadProps } from '../thread/AgentThread';

export interface AgentPaneProps extends Omit<ComponentPropsWithRef<'aside'>, 'children'>,
  Pick<AgentThreadProps, 'renderText' | 'renderProposal'> {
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
  /** Turn off the built-in launcher when the host provides its own. */
  launcher?: boolean;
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
  const input = node?.querySelector<HTMLElement>('.able-AgentComposer textarea:enabled, .able-AgentComposer button:enabled');
  (input ?? node?.querySelector<HTMLElement>('button:enabled'))?.focus();
}

const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

/** A conversation beside the console. Supply a bounded parent for dock and region.
 * Machine kits always use the host's region. Use renderProposal to supply live process data and guarded review. */
export function AgentPane({ placement, label, isOpen, defaultOpen, onOpenChange, prompts, emptyState, shortcut,
  strings, composer = {}, unavailable, onNewConversation, launcher = true, renderText, renderProposal,
  className, ref, onKeyDown, ...rest }: AgentPaneProps) {
  const m = useMessages('agentPane', strings);
  const { name, run, messages, changes, offline, store, proposals } = useAgent();
  const machine = useKit().purpose === 'machine';
  const phone = useMediaQuery('(width < 30rem)');
  const narrow = useMediaQuery('(width < 45rem)');
  const mode = machine ? 'region' : placement ?? (narrow ? 'sheet' : 'dock');
  const sheet = mode === 'sheet' || (mode === 'concierge' && phone);
  const [own, setOwn] = useState(defaultOpen);
  const open = isOpen ?? own ?? mode === 'dock';
  const [peek, setPeek] = useState(false);
  const [activity, setActivity] = useState(false);
  const [readReplies, setReadReplies] = useState(true);
  const [archived, setArchived] = useState(new Set<string>());
  const draft = useAgentDraft(composer);
  const node = useRef<HTMLElement>(null);
  const merged = useMergedRef(node, ref);
  const trigger = useRef<HTMLButtonElement>(null);
  const previous = useRef(open);
  const title = label ?? name;
  const questions = prompts ?? composer.prompts ?? [];
  const working = isWorking(run);
  const collapsed = sheet && peek;
  const pending = Array.from(changes.values()).filter(isPendingChange);
  const visible = messages.filter(message => !archived.has(message.runId));

  function toggle(next: boolean) {
    setPeek(false);
    setOwn(next);
    onOpenChange?.(next);
  }
  useLayoutEffect(() => {
    if (previous.current && !open) {
      setPeek(false);
      const back = trigger.current ?? store.consoleFocus;
      // The modal focus scope releases the console after layout effects.
      requestAnimationFrame(() => { if (back?.isConnected) back.focus(); });
    }
    if (!previous.current && open) focusInput(node.current);
    previous.current = open;
  }, [open, store]);

  async function beforeShow() {
    if (!sheet || !open || collapsed) return;
    // Unmount the modal scope before focus crosses to the console. Its restore
    // callback is disabled because Show has its own destination.
    flushSync(() => setPeek(true));
    await nextFrame();
  }

  function reveal(changeId?: string) {
    if (!open) toggle(true);
    if (changeId) setArchived(new Set());
    setActivity(false);
    setPeek(false);
    requestAnimationFrame(() => {
      const root = node.current;
      const row = changeId && Array.from(root?.querySelectorAll<HTMLElement>('[data-agent-change]') ?? [])
        .find(element => element.dataset.agentChange === changeId);
      const proposal = changeId && store.getSnapshot().changes.get(changeId)?.proposalId;
      const card = proposal && Array.from(root?.querySelectorAll<HTMLElement>('[data-agent-proposal]') ?? [])
        .find(element => element.dataset.agentProposal === proposal);
      const focus = row || (card && card.querySelector<HTMLElement>('h3,button'));
      if (focus) {
        if (!focus.hasAttribute('tabindex')) focus.tabIndex = -1;
        focus.focus();
      } else focusInput(root);
    });
  }
  useAgentPane({ element: () => node.current, open: reveal, beforeShow, shortcut: !machine && shortcut });

  function start() {
    if (onNewConversation) onNewConversation();
    else {
      // Never hide an outstanding review or a queued turn.
      const keep = new Set(messages.filter(item => item.status === 'queued' ||
        item.proposalIds?.some(id => pending.some(record => record.proposalId === id))).map(item => item.runId));
      setArchived(new Set(messages.map(item => item.runId).filter(id => !keep.has(id))));
    }
    draft.setText('');
    draft.attachments.forEach(file => draft.files.onRemove(file.id));
    reveal();
  }

  if (!open) return launcher ? <Button ref={trigger} variant="outline" aria-expanded={false}
    className="able-AgentPane-launcher" data-placement={mode} iconStart={<Icon name="sparkle" />}
    onPress={() => toggle(true)}>{machine ? m.assist : title}
    {!machine && !!pending.length && ' · ' + pending.length}
  </Button> : null;

  const heading = <span className="able-AgentPane-name"><Icon name="sparkle" />{title}</span>;
  const latest = plainText(visible.findLast(item => item.text)?.text ?? '') || undefined;
  const pane = <Landmark {...rest} label={title} ref={merged} data-placement={mode}
    data-peek={collapsed || undefined} className={cx('able-AgentPane', className)}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (mode === 'concierge' && !sheet && event.key === 'Escape' && !event.defaultPrevented) toggle(false);
    }}>
    <div className="able-AgentPane-head">
      <div className="able-AgentPane-info">
        {(!sheet || collapsed) && heading}
        <AgentStatus readReplies={readReplies && !unavailable} showStop={activity || collapsed || !!unavailable} />
      </div>
      {collapsed ? <Button variant="ghost" iconOnly aria-label={m.expand} onPress={() => reveal()}><Icon name="chevron-up" /></Button> :
        <>
          {sheet && <Button variant="ghost" iconOnly aria-label={m.back} onPress={() => {
            const back = store.consoleFocus;
            void beforeShow().then(() => (back?.isConnected ? back : node.current?.querySelector('button'))?.focus());
          }}><Icon name="chevron-down" /></Button>}
          <MenuTrigger>
            <Button variant="ghost" iconOnly aria-label={m.menu}><Icon name="more" /></Button>
            <Popover placement="bottom end">
              <Menu aria-label={m.menu}>
                <MenuItem isDisabled={working || !!unavailable} onAction={start}>{m.newChat}</MenuItem>
                <MenuItem isDisabled={!!unavailable} onAction={() => setActivity(!activity)}>{activity ? m.resume : m.activity}</MenuItem>
                <MenuItem onAction={() => setReadReplies(!readReplies)}>{readReplies ? m.stopReading : m.read}</MenuItem>
                <MenuItem onAction={() => toggle(false)}>{m.close}</MenuItem>
              </Menu>
            </Popover>
          </MenuTrigger>
        </>}
      {(!sheet || collapsed) && <Button variant="ghost" iconOnly aria-label={m.close} onPress={() => toggle(false)}>
        <Icon name="close" />
      </Button>}
    </div>
    {collapsed ? <div className="able-AgentPane-line">{unavailable ?? latest ?? m.greeting}</div> :
      unavailable ? <div className="able-AgentPane-banner"><Icon name="lock" />{unavailable}</div> :
      activity ? <div className="able-AgentPane-activity">
        <Button variant="link" onPress={() => reveal()}>{m.resume}</Button>
        <AgentActivity />
      </div> :
      <>
        {offline && <div className="able-AgentPane-banner"><Icon name="offline" />{m.offline}</div>}
        <AgentThread messages={visible} renderText={renderText} renderProposal={renderProposal} emptyState={<>
          {emptyState ?? <div className="able-AgentPane-welcome">
            <Text role="title3">{m.greeting}</Text><Text role="callout" tone="secondary">{m.hint}</Text>
          </div>}
          {!draft.promptsOnly && !!questions.length && <SuggestedPrompts prompts={questions} context={draft.visible}
            onSend={() => {
              draft.attachments.forEach(file => draft.files.onRemove(file.id));
              focusInput(node.current);
            }}
            isDisabled={composer.isDisabled || draft.blocked} />}
        </>}>
          {proposals.filter(p => !messages.some(item => item.proposalIds?.includes(p.id)) &&
            pending.some(record => record.proposalId === p.id)).map(p =>
            <div key={p.id} data-agent-proposal={p.id}>{renderProposal ? renderProposal(p) : <ProposalCard proposal={p} />}</div>)}
        </AgentThread>
        <div className="able-AgentPane-foot">
          <ComposerView {...composer} prompts={questions} draft={draft} />
        </div>
      </>}
  </Landmark>;
  return sheet && !collapsed ? <Sheet title={heading} edge={phone ? 'bottom' : 'end'} isOpen
    className="able-AgentPane-sheet" closeLabel={m.close} onOpenChange={toggle} restoreFocus={() => null}>
    {pane}
  </Sheet> : pane;
}
