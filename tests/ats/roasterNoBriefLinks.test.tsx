import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { FixTheseFirst } from '../../src/features/ats/components/FixTheseFirst';
import { JobRoleProjectBridge } from '../../src/features/suite/briefs/components/JobRoleProjectBridge';
import type { JobRoleSkillItem } from '../../src/features/suite/briefs/engine/jobRoleProjectMatcher';
import type { FixFirstItem } from '../../src/features/ats/engine/types';

// Leaving the Roaster report for Project Briefs loses the report, with no way back,
// so the report itself links away to no Project Brief.
const html = (el: React.ReactElement) => renderToString(<MemoryRouter>{el}</MemoryRouter>);

describe('Roaster report links away to no Project Brief', () => {
  it('older scans: Fix These First shows missing items without a Build Proof Project link', () => {
    const items = [
      { type: 'missing_must_have', title: 'Kubernetes', reason: 'The post requires it.' },
      { type: 'missing_preferred', title: 'Terraform', reason: 'The post prefers it.' },
      { type: 'weak_bullet', title: 'Add a result', reason: 'No measured result.' },
    ] as unknown as FixFirstItem[];
    const out = html(<FixTheseFirst items={items} />);
    expect(out).toContain('Kubernetes');
    expect(out).not.toMatch(/\/tools\/build-briefs|Build Proof Project/);
  });

  it('project ideas keep Preview but drop the Project Briefs links when told to', () => {
    const skills: JobRoleSkillItem[] = [
      { name: 'Python', status: 'verified', isMandatory: true },
      { name: 'Docker', status: 'verified', isMandatory: false },
      { name: 'Apache Kafka', status: 'gap', isMandatory: true },
      { name: 'Redis', status: 'gap', isMandatory: false },
    ];
    const withLinks = html(<JobRoleProjectBridge skills={skills} roleTitle="Distributed Systems Engineer" />);
    expect(withLinks).toMatch(/\/tools\/build-briefs/);
    const inRoaster = html(<JobRoleProjectBridge skills={skills} roleTitle="Distributed Systems Engineer" linkToBriefs={false} />);
    expect(inRoaster).toContain('Preview the design');
    expect(inRoaster).not.toMatch(/\/tools\/build-briefs|Choose this one/);
  });
});
