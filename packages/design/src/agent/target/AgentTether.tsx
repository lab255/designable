'use client';

import { useEffect, useReducer, useState } from 'react';
import { useLocale } from 'react-aria-components';
import { AlertDialog } from '../../react/alert-dialog/AlertDialog';
import { Button } from '../../react/button/Button';
import { Checkbox } from '../../react/checkbox/Checkbox';
import { Icon } from '../../react/icon/Icon';
import { Menu, MenuItem, MenuTrigger } from '../../react/menu/Menu';
import type { Strings } from '../../react/messages/catalogue';
import { useMessages } from '../../react/messages/Messages';
import { Popover } from '../../react/popover/Popover';
import { useAgent } from '../core/AgentProvider';
import type { AgentMark } from '../core/marks';
import { grantable } from '../core/permissions';
import type { AgentCallRecord, AskUserInput, PresentOptionsInput } from '../core/types';
import { ParametersForm } from '../call/ParametersForm';
import { AgentQuestion } from '../question/AgentQuestion';
import { AgentDiff } from '../diff/AgentDiff';
import { targetDescription } from './description';

interface Props {
  record: AgentMark;
  strings?: Strings<'agentTarget'>;
  close(restore?: boolean): void;
}

/** The console side of a decision. Never execute a tool here, including on retry. */
export function AgentTether({ record, strings, close }: Props) {
  const { store, name, offline } = useAgent();
  const m = useMessages('agentTarget', strings);
  const { locale } = useLocale();
  const [confirming, confirm] = useState<AgentCallRecord>();
  const [editing, setEdit] = useState<AgentCallRecord>();
  const [refusal, refuse] = useState<string>();
  const [why, explain] = useState(false);
  const [answers, select] = useState<string[]>([]);
  // Moving focus from the field into the tether releases the store's editing guard.
  const [, check] = useReducer(n => n + 1, 0);
  useEffect(() => {
    document.addEventListener('focusin', check);
    return () => document.removeEventListener('focusin', check);
  }, []);
  const { state, call, change, source } = record;
  if (!call) return <>{source?.title}{source?.detail && <span>{source.detail}</span>}</>;
  const { who, word, time } = targetDescription(record, '', false, name, locale, m);
  const { id, optionId, caller } = call;
  const remote = call.executes === 'remote';
  // A local tool with the same name must never supply metadata or actions.
  if (remote && (call.hold !== 'held' || call.confirmed || call.status !== 'awaiting')) {
    return <span className="able-AgentTether-summary"><strong>{who}</strong>{word}{call.error}</span>;
  }
  const tool = remote ? undefined : store.tool(call.tool);
  const parent = call.parentId ? store.call(call.parentId) : undefined;
  const comparison = parent?.tool === 'present_options' ? parent.input as PresentOptionsInput : undefined;
  const choice = comparison?.options.find(o => o.id === optionId);
  const question = state === 'question' ? call.input as AskUserInput : undefined;
  const comparing = !remote && call.tool === 'present_options';
  const option = comparing ?
    (call.input as PresentOptionsInput).options.find(o => o.id === optionId) : undefined;
  const requests = option?.calls.map(item => ({ tool: store.tool(item.tool), input: item.input }));
  const applied = state === 'changed';
  const preview = state === 'preview';
  const conflict = state === 'conflict';
  const proposed = state === 'proposed';
  const review = call.status === 'handoff' || call.risk === 'physical' || (!remote && call.risk === 'irreversible');
  const canAct = !review && (!comparing || !!option) && (applied ? !!tool?.undo && !call.undoUnavailable :
    preview ? requests ? requests.every(r => r.tool?.effect === 'write' && !r.tool.handoff) : call.effect === 'write'
    : proposed || conflict || state === 'failed' && call.executes === 'app' && call.input !== undefined);
  const checkAction = (confirmed = false) => {
    if (comparing) return option ? store.canApplyOption(id, option.id, { confirmed }) : store.strings.unavailable;
    if (offline) return store.strings.offline;
    if (!canAct) return true;
    if (applied) return store.canUndo(id);
    return store.canApprove(id, { useSuggestion: conflict });
  };
  const available = checkAction();
  // Merely focusing the non-editable grid cell also protects it in the
  // store. That guard clears when the person moves into this popover.
  const problem = !comparing && available === store.strings.editing ? undefined : available !== true ? available : call.error;
  // A consequential comparison is eligible to open the dialog. Only its
  // accept action can recheck the plan with confirmation and apply it.
  const needsConsent = !!option && available === store.strings.consequential;
  const blocked = available !== true && !needsConsent;
  const consequential = needsConsent || store.requiresConfirmation(id) || requests?.some(r => r.tool?.risk === 'consequential' || r.tool?.risk === 'irreversible');
  const reason = requests?.map(r => r.tool?.consequence?.(r.input)).filter(Boolean).join(' ') || store.consequence(id);
  const label = applied ? m.undo : conflict ? m.use : state === 'failed' ? m.retry : preview ? m.apply : m.approve;
  const open = () => { close(); store.open(id); };
  const decide = (action: () => unknown) => {
    if (store.call(id) !== call) return;
    action();
    close(true);
  };
  const submit = async (remember = false, confirmed = false) => {
    if (store.call(id) !== call || confirmed && confirming !== call) return;
    const allowed = checkAction(confirmed);
    if (allowed !== true) return refuse(allowed);
    refuse(undefined);
    confirm(undefined);
    const ok = applied ? await store.undo(id, { confirmed })
      : option ? await store.applyOption(id, option.id, undefined, { confirmed })
      : await store.approve(id, { confirmed, useSuggestion: conflict,
        grant: remember ? { tool: call.tool, caller: caller?.name } : undefined });
    if (ok) close(true);
    else {
      const reason = option && checkAction(confirmed);
      refuse(typeof reason === 'string' ? reason : store.call(id)?.error ?? store.strings.refused);
    }
  };
  const skip = () => decide(() => {
    if (question || preview) store.dismiss(id);
    else if (conflict || call.executes === 'remote') store.deny(id);
    else store.skip(id);
  });
  const editable = proposed && !review && call.executes === 'app' && tool &&
    (tool.edit || tool.input.type !== 'object' || Object.keys(tool.input.properties ?? {}).length > 0);
  const grant = proposed && !review && call.executes === 'app' && tool?.undo && grantable(tool, store.options.policy) && call.risk === 'reversible';
  const detail = option?.summary || reason || (call.input !== undefined ? tool?.describe?.(call.input) : undefined);
  const edit = async () => {
    if (!tool?.edit) return setEdit(call);
    const input = await tool.edit(call.input);
    if (input !== undefined && store.call(id) === call && await store.previewInput(id, input)) setEdit(call);
  };
  const point = (option: string) => ({
    onHoverStart: () => store.selectOption(id, option),
    onHoverEnd: () => store.selectOption(id),
    onFocus: () => store.selectOption(id, option),
    onBlur: () => store.selectOption(id),
  });
  const diffs = call.changes.map(c => <AgentDiff key={c.id} strings={strings}
    before={call.current?.[c.target] ?? c.before} after={c.after} applied={applied} />);
  const optionTitle = choice ? comparison?.title : option ? (call.input as PresentOptionsInput).title : undefined;
  const skipAction = preview && call.tool !== 'ask_user' || question || proposed && !review;
  const more = editable || detail || grant || store.pane;
  if (question?.kind === 'form') return <AgentQuestion call={call} onAnswer={value => decide(() => store.answer(id, value))} />;
  if (editing && tool && proposed && !confirming) return <ParametersForm
    schema={tool.input} input={call.input} label={label} disabled={available !== true}
    preview={input => store.previewInput(id, input)} save={() => consequential ? confirm(call) : submit()}
    cancel={async () => { await store.previewInput(id, editing.input); setEdit(undefined); }} />;
  return <>
    <span className="able-AgentTether-summary">
      {optionTitle && <strong>{optionTitle} · {choice?.label ?? option?.label}</strong>}
      <span className="able-AgentTether-status">
        <Icon name={conflict || state === 'failed' ? 'warning' : question ? 'question' : preview ? 'eye' : 'sparkle'} />
        <span>
          {(caller || remote) && !applied && <><strong>{who}</strong> · </>}
          {applied ? m.changedAt(who, time) : question ? question.question : proposed && !review ? m.proposal : word}
        </span>
      </span>
      {source?.title ?? (call.changes.length ? <span className="able-AgentTether-diffs">{diffs}</span> :
        !question && (detail || tool?.title || call.tool))}
    </span>
    {question?.options?.map(o => question.kind === 'multi'
      ? <Checkbox {...point(o.id)} key={o.id} isSelected={answers.includes(o.id)}
          onChange={on => select(on ? [...answers, o.id] : answers.filter(a => a !== o.id))}>{o.label}</Checkbox>
      : <Button {...point(o.id)} key={o.id} size="small" variant="outline" onPress={() => decide(() => store.answer(id, o.id))}>
          {o.label}
        </Button>)}
    {question?.kind === 'multi' && <Button size="small" isDisabled={!answers.length}
      onPress={() => decide(() => store.answer(id, answers))}>{m.next}</Button>}
    {(canAct || skipAction || conflict || more || state === 'applying') && <div className="able-AgentTether-actions" data-decision={m.approve}>
      {conflict && <Button size="small" variant="outline" onPress={skip}>{m.keep}</Button>}
      {canAct && <Button size="small" variant="solid" tone="accent" isDisabled={blocked}
        onPress={() => consequential ? confirm(call) : submit()}>{label}</Button>}
      {skipAction && <Button size="small" variant="ghost" onPress={skip}>
        {preview ? m.dismiss : m.skip}
      </Button>}
      {more && <MenuTrigger>
        <Button size="small" iconOnly variant="ghost" aria-label={m.menu}><Icon name="more" /></Button>
        <Popover placement="bottom end">
          <Menu aria-label={m.menu}>
            {editable && <MenuItem onAction={() => void edit()}>{m.edit}</MenuItem>}
            {detail && <MenuItem onAction={() => explain(!why)}>{m.why}</MenuItem>}
            {grant && <MenuItem isDisabled={available !== true} onAction={() => submit(true)}>
              {caller ? m.allowFor(tool.title, who) : m.allow(tool.title)}
            </MenuItem>}
            {store.pane && <MenuItem onAction={open}>{m.open(name)}</MenuItem>}
          </Menu>
        </Popover>
      </MenuTrigger>}
    </div>}
    {refusal ? <span role="alert">{comparing && blocked ? available : refusal}</span> : problem && <span>{problem}</span>}
    {why && <span className="able-AgentTether-reason">{detail}</span>}
    {confirming && <AlertDialog isOpen onOpenChange={v => { if (!v) confirm(undefined); }}
      title={[label, detail || change?.label || tool?.title || who || call.tool].filter(Boolean).join(' · ')}
      description={reason || (call.risk === 'irreversible' ? m.irreversible : store.strings.consequential)}
      actions={[{ role: 'cancel', label: store.strings.cancel }, {
        role: 'default', label, isDisabled: blocked || confirming !== call, onPress: () => submit(false, true),
      }]}>{diffs}</AlertDialog>}
  </>;
}
