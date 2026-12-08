// The ATS Roaster opens with the JD the user picked in My Space or the JD Library:
// ?jd=<savedJdId>, or prefillJdText passed in route state.
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { useAtsRoasterController } from '@/features/ats/hooks/useAtsRoasterController';
import { useSavedJdStore } from '@/store/savedJdStore';
import { ProfileProvider } from '@/features/suite/profile/ProfileContext';

let captured = '';
function Probe() {
  captured = (useAtsRoasterController() as any).jobText;
  return null;
}

const JD_TEXT = 'Backend Engineer\nRequirements:\n- Java and Spring Boot services.\n- PostgreSQL.';

describe('Roaster JD handoff', () => {
  beforeEach(() => {
    useSavedJdStore.setState({ jds: [] });
    captured = '';
  });

  it('loads a saved JD by id from ?jd=', () => {
    const res = useSavedJdStore.getState().saveJd({ title: 'Backend @ Acme', company: 'Acme', source: 'pasted', text: JD_TEXT, tags: [] } as any);
    const id = (res as any).jd?.id ?? useSavedJdStore.getState().jds[0].id;
    renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/tools/resume-checker?jd=${encodeURIComponent(id)}`]}>
        <ProfileProvider>
          <Probe />
        </ProfileProvider>
      </MemoryRouter>
    );
    expect(captured).toBe(JD_TEXT);
  });

  it('loads JD text passed in route state (JD Library "Scan with this JD")', () => {
    renderToStaticMarkup(
      <MemoryRouter initialEntries={[{ pathname: '/tools/resume-checker', state: { prefillJdText: JD_TEXT, prefillJdTitle: 'Saved' } }]}>
        <ProfileProvider>
          <Probe />
        </ProfileProvider>
      </MemoryRouter>
    );
    expect(captured).toBe(JD_TEXT);
  });

  it('starts empty with no handoff', () => {
    renderToStaticMarkup(
      <MemoryRouter initialEntries={['/tools/resume-checker']}>
        <ProfileProvider>
          <Probe />
        </ProfileProvider>
      </MemoryRouter>
    );
    expect(captured).toBe('');
  });
});
