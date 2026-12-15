'use client';

import type { MessageCatalogue } from '../../react/messages/catalogue';
import { Button, useLocale } from 'react-aria-components';
import { StableLabel } from '../../react/layout/StableLabel';
import { Icon } from '../../react/icon/Icon';
import type { Alarm, AlarmActions } from './AlarmBanner';

export function AlarmControls({ messages: m, alarm, onAcknowledge, onShelve, onUnshelve, isDisabled, shelfMinutes = 10 }:
  AlarmActions & { alarm: Alarm; messages: MessageCatalogue['machineAlarm'] }) {
  const { id, source, message, acknowledged, shelvedUntil } = alarm;
  const { locale } = useLocale();
  const shelf = m.shelve(shelfMinutes, locale);
  const acknowledgement = acknowledged ? m.acknowledged : m.acknowledge;
  return (
    <>
      {isDisabled && <span className="able-MachineNote"><Icon name="lock" /> {m.viewOnly}</span>}
      {!isDisabled && (onAcknowledge || (shelvedUntil ? onUnshelve : onShelve)) &&
        <div className="able-MachineRow">
          {onAcknowledge && <Button className="able-MachineKey" data-variant={acknowledged ? 'quiet' : 'solid'}
            aria-disabled={acknowledged || isDisabled || undefined} aria-label={m.actionName(acknowledgement, source, message)}
            onPress={() => { if (!acknowledged) onAcknowledge(id); }}>
            <Icon name="check" style={{ visibility: acknowledged ? undefined : 'hidden' }} />
            <StableLabel alternate={acknowledged ? m.acknowledge : m.acknowledged}>{acknowledgement}</StableLabel>
          </Button>}
          {shelvedUntil ? onUnshelve && <Button className="able-MachineKey" data-variant="quiet"
            aria-label={m.actionName(m.unshelve, source, message)} onPress={() => onUnshelve(id)}><StableLabel alternate={shelf}>{m.unshelve}</StableLabel></Button>
            : onShelve && <Button className="able-MachineKey" data-variant="quiet" isDisabled={isDisabled || !(shelfMinutes > 0 && Number.isFinite(shelfMinutes))}
              aria-label={m.shelfName(shelf, source, message)}
              onPress={() => onShelve(id, shelfMinutes)}><StableLabel alternate={m.unshelve}>{shelf}</StableLabel></Button>}
        </div>}
    </>
  );
}
