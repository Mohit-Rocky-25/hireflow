import React from 'react';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { ProfileProvider } from '../../../src/features/suite/profile/ProfileContext';
import { ResumeChecker } from '../../../src/pages/tools/ResumeChecker';

const INTRO_LINE = 'Paste your resume and one job description.';

describe('ATS Roaster intro', () => {
  it('shows the intro on the input screen', () => {
    const html = renderToString(
      <ProfileProvider>
        <MemoryRouter>
          <ResumeChecker />
        </MemoryRouter>
      </ProfileProvider>
    );
    expect(html).toContain('data-testid="roaster-intro"');
    expect(html).toContain(INTRO_LINE);
  });

  it('renders the intro only while no report is shown', () => {
    const src = readFileSync(resolve(__dirname, '../../../src/pages/tools/ResumeChecker.tsx'), 'utf8');
    const intro = src.indexOf('data-testid="roaster-intro"');
    expect(intro).toBeGreaterThan(-1);
    const gate = src.lastIndexOf('{!engineResult && (', intro);
    expect(gate).toBeGreaterThan(-1);
    // Nothing else opens between the gate and the intro block, so the gate wraps it.
    expect(src.slice(gate, intro)).not.toMatch(/\}\)?\s*\n\s*\{/);
    expect(src.split(INTRO_LINE).length - 1).toBe(1);
  });
});
