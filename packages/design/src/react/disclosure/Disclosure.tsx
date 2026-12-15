'use client';

import { createContext, useContext, useSyncExternalStore, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Button, Disclosure as Root, DisclosurePanel, Heading } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { rx } from '../shared';

export interface DisclosureProps extends Omit<ComponentPropsWithRef<typeof Root>, 'title' | 'children'> {
  title: ReactNode;
  level?: number;
  children: ReactNode;
}

// The native fallback groups its summaries just like DisclosureGroup.
export const SummaryGroup = createContext<string | undefined>(undefined);
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

/** Show supporting information in place. Enter and Space toggle the panel while focus stays on its heading. */
export function Disclosure({ title, level = 3, children, className, ...rest }: DisclosureProps) {
  const hydrated = useSyncExternalStore(subscribe, client, server);
  const name = useContext(SummaryGroup);
  // Keep a native opener if scripts fail. React Aria supplies the heading,
  // button and hidden-until-found panel after hydration with the same metrics.
  if (!hydrated) return (
    <Root {...rest} className={rx('able-Disclosure', className)}>
      {({ isExpanded }) => (
        <details name={name} open={isExpanded}>
          <summary className="able-Disclosure-trigger">
            {title}
            <Icon className="able-Disclosure-indicator" name="chevron-down" />
          </summary>
          <div className="able-Disclosure-body">{children}</div>
        </details>
      )}
    </Root>
  );
  return (
    <Root {...rest} className={rx('able-Disclosure', className)}>
      <Heading level={level}>
        <Button slot="trigger" className="able-Disclosure-trigger">
          {title}
          <Icon className="able-Disclosure-indicator" name="chevron-down" />
        </Button>
      </Heading>
      <DisclosurePanel className="able-Disclosure-panel">
        <div className="able-Disclosure-body">{children}</div>
      </DisclosurePanel>
    </Root>
  );
}
