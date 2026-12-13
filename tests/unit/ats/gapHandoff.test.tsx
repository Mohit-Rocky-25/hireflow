import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { FixTheseFirst } from '../../../src/features/ats/components/FixTheseFirst';
import { SkillsTab } from '../../../src/features/ats/components/SkillsTab';
import { FixFirstItem, SkillResult } from '../../../src/features/ats/engine/types';

describe('Interactive 1-Click Gap Handoff (P3)', () => {
  it('keeps FixTheseFirst in the report: no Project Brief link on a missing item', () => {
    const items: FixFirstItem[] = [
      {
        title: 'Kubernetes Container Orchestration',
        reason: 'Mandatory role requirement completely missing from project bullets.',
        expectedScoreGain: 12,
        type: 'missing_must_have',
      },
      {
        title: 'Quantify Distributed Latency Outcomes',
        reason: 'Bullet lacks quantified percentage or latency numbers.',
        expectedScoreGain: 8,
        type: 'weak_bullet',
      },
    ];

    const html = renderToString(
      <MemoryRouter>
        <FixTheseFirst items={items} />
      </MemoryRouter>
    );

    // Leaving for Project Briefs lost the report, so gaps link nowhere; weak bullets point to the in-report rewrites.
    expect(html).toContain('Kubernetes Container Orchestration');
    expect(html).not.toMatch(/\/tools\/tailor|Tailor/);
    expect(html).not.toMatch(/Build Proof Project|\/tools\/build-briefs/);
    expect(html).toContain('Bullet Rewrites');
  });

  it('keeps SkillsTab in the report: no Project Brief link beside a missing skill', () => {
    const mockSkills: SkillResult[] = [
      {
        skillId: 'docker',
        canonical: 'Docker',
        category: 'devops',
        required: 'must',
        found: false,
        status: 'missing',
        proficiency: 0,
        evidence: [],
      },
    ];

    const html = renderToString(
      <MemoryRouter>
        <SkillsTab skills={mockSkills} />
      </MemoryRouter>
    );

    expect(html).toContain('No text evidence found in resume');
    expect(html).not.toMatch(/\/tools\/tailor|Tailor/);
    expect(html).not.toContain('Project Brief');
    expect(html).not.toContain('/tools/build-briefs');
    expect(html).toContain('Certify');
    expect(html).toContain('/tools/credential-engine?q=Docker');
  });
});
