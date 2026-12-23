import React from 'react';
import { useIsPhone } from './useIsPhone';

/** A page's heading on phones: its name, one plain sentence, and at most a row of actions. */
export function PhoneHead({ title, lead, children }: { title: string; lead?: React.ReactNode; children?: React.ReactNode }) {
  if (!useIsPhone()) return null;
  return (
    <header className="hm-head">
      <h1 className="hm-h1">{title}</h1>
      {lead && <p className="hm-lead">{lead}</p>}
      {children && <div className="hm-rail" style={{ marginTop: 16 }}>{children}</div>}
    </header>
  );
}
