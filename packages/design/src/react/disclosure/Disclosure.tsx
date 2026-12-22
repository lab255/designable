'use client';

import { createContext, useContext, useSyncExternalStore, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Button, Disclosure as Root, DisclosurePanel, Heading } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { rx } from '../shared';

export interface DisclosureProps extends Omit<ComponentPropsWithRef<typeof Root>, 'title' | 'children'> {
  title: ReactNode;
  level?: number;
  children: ReactNode;
  /**
   * Where the chevron sits. `end` (the default, as in Accordion): the trigger is
   * a full-width row with the chevron at its trailing edge. `start`: the trigger
   * hugs its title, the chevron leads and points to the title while closed, and
   * the panel lines up under the title. Use `start` for a quiet inline toggle
   * such as "Advanced options" in a form or a note under a table.
   */
  chevronPosition?: 'end' | 'start';
}

// The native fallback groups its summaries just like DisclosureGroup.
export const SummaryGroup = /* @__PURE__ */ createContext<string | undefined>(undefined);
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

/** Show supporting information in place. Enter and Space toggle the panel while focus stays on its heading. */
export function Disclosure({ title, level = 3, children, chevronPosition = 'end', className, ...rest }: DisclosureProps) {
  const hydrated = useSyncExternalStore(subscribe, client, server);
  const name = useContext(SummaryGroup);
  // Keep a native opener if scripts fail. React Aria supplies the heading,
  // button and hidden-until-found panel after hydration with the same metrics.
  const indicator = <Icon className="able-Disclosure-indicator" name="chevron-down" />;
  const start = chevronPosition === 'start';
  const label = <span className="able-Disclosure-title">{title}</span>;
  if (!hydrated) return (
    <Root {...rest} className={rx('able-Disclosure', className)} data-chevron={chevronPosition}>
      {({ isExpanded }) => (
        <details name={name} open={isExpanded}>
          <summary className="able-Disclosure-trigger">
            {start && indicator}
            {label}
            {!start && indicator}
          </summary>
          <div className="able-Disclosure-body">{children}</div>
        </details>
      )}
    </Root>
  );
  return (
    <Root {...rest} className={rx('able-Disclosure', className)} data-chevron={chevronPosition}>
      <Heading level={level}>
        <Button slot="trigger" className="able-Disclosure-trigger">
          {start && indicator}
          {label}
          {!start && indicator}
        </Button>
      </Heading>
      <DisclosurePanel className="able-Disclosure-panel">
        <div className="able-Disclosure-body">{children}</div>
      </DisclosurePanel>
    </Root>
  );
}
