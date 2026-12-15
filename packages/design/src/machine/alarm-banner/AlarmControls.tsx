'use client';

import { Button } from 'react-aria-components';
import { StableLabel } from '../../react/layout/StableLabel';
import { Icon } from '../../react/icon/Icon';
import type { Alarm, AlarmActions } from './AlarmBanner';

export function AlarmControls({ alarm, onAcknowledge, onShelve, onUnshelve, isDisabled, shelfMinutes = 10 }:
  AlarmActions & { alarm: Alarm }) {
  const { id, source, message, acknowledged, shelvedUntil } = alarm;
  const description = source + ' ' + message;
  return (
    <>
      {isDisabled && <span className="able-MachineNote"><Icon name="lock" /> View only</span>}
      {!isDisabled && (onAcknowledge || (shelvedUntil ? onUnshelve : onShelve)) &&
        <div className="able-MachineRow">
          {onAcknowledge && <Button className="able-MachineKey" data-variant={acknowledged ? 'quiet' : 'solid'}
            aria-disabled={acknowledged || isDisabled || undefined} aria-label={(acknowledged ? 'Acknowledged ' : 'Acknowledge ') + description}
            onPress={() => { if (!acknowledged) onAcknowledge(id); }}>
            <Icon name="check" style={{ visibility: acknowledged ? undefined : 'hidden' }} />
            <StableLabel alternate={acknowledged ? 'Acknowledge' : 'Acknowledged'}>{acknowledged ? 'Acknowledged' : 'Acknowledge'}</StableLabel>
          </Button>}
          {shelvedUntil ? onUnshelve && <Button className="able-MachineKey" data-variant="quiet"
            aria-label={'Unshelve ' + description} onPress={() => onUnshelve(id)}><StableLabel alternate={'Shelve ' + shelfMinutes + ' min'}>Unshelve</StableLabel></Button>
            : onShelve && <Button className="able-MachineKey" data-variant="quiet" isDisabled={isDisabled || !(shelfMinutes > 0 && Number.isFinite(shelfMinutes))}
              aria-label={'Shelve ' + shelfMinutes + ' min, ' + description}
              onPress={() => onShelve(id, shelfMinutes)}><StableLabel alternate="Unshelve">{'Shelve ' + shelfMinutes + ' min'}</StableLabel></Button>}
        </div>}
    </>
  );
}
