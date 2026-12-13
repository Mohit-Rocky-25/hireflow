import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { JobRoleProjectBridge } from '../../src/features/suite/briefs/components/JobRoleProjectBridge';
import type { JobRoleSkillItem } from '../../src/features/suite/briefs/engine/jobRoleProjectMatcher';

// Leaving the Roaster report for Project Briefs loses the report, with no way back,
// so the report itself links away to no Project Brief.
const html = (el: React.ReactElement) => renderToString(<MemoryRouter>{el}</MemoryRouter>);

describe('Project ideas inside the Roaster report link away to no Project Brief', () => {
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
