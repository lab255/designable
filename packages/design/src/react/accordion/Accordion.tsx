'use client';

import { useId, type ComponentPropsWithRef } from 'react';
import { DisclosureGroup } from 'react-aria-components';
import { SummaryGroup } from '../disclosure/Disclosure';
import { rx } from '../shared';

export type AccordionProps = ComponentPropsWithRef<typeof DisclosureGroup>;

/** A group of Disclosures. One opens at a time unless allowsMultipleExpanded is set. Tab between headings. */
export function Accordion({ className, ...rest }: AccordionProps) {
  const name = useId();
  return (
    <SummaryGroup.Provider value={rest.allowsMultipleExpanded ? undefined : name}>
      <DisclosureGroup {...rest} className={rx('able-Accordion', className)} />
    </SummaryGroup.Provider>
  );
}
