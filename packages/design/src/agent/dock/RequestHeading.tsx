'use client';

import { createContext, useContext, type ReactNode } from 'react';

export const NextRequest = createContext<string | undefined>(undefined);

// Keep the queue count outside the heading's accessible name.
export function RequestHeading({ id, children }: { id: string; children: ReactNode }) {
  const next = useContext(NextRequest);
  return <div className="able-AgentDock-heading">
    <h3 tabIndex={-1} id={id}>{children}</h3>
    {next && <span className="able-AgentDock-next">{next}</span>}
  </div>;
}
