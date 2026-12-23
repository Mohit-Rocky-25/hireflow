import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { BriefDetailModal } from '../../src/features/suite/briefs/components/BriefDetailModal';
import { BRIEF_LIST, loadFullBrief } from '../../src/features/suite/briefs/briefIndex';
import { JobSuggestions } from '../../src/features/suggest/JobSuggestions';
import type { SuggestInput } from '../../src/features/suggest/suggest';

// Leaving the Roaster report for another page loses the report, with no way back. So the suggestions
// inside it open a project in a pop-up, link to no HireFlow page, and open other sites in a new tab.
const need = (label: string, id: string) => ({ label, skillIds: [id], tag: 'required' as const, level: 'missing' as const, quote: `Hands-on experience with ${label}` });
const input: SuggestInput = {
  roleTitle: 'Backend Engineer', year: 2026,
  resumeText: 'Riya\nB.Tech, 2026\nSkills: Java, Spring Boot\n- Built a REST API in Spring Boot',
  jobText: 'Backend Engineer\nRequirements\nApache Kafka\nRedis\nPostgreSQL\nAWS Certified Developer is a plus',
  needs: [need('Kafka', 'kafka'), need('Redis', 'redis'), need('PostgreSQL', 'postgresql')],
};

describe('Suggestions inside the Roaster report never lose the report', () => {
  const html = renderToString(<MemoryRouter><JobSuggestions input={input} /></MemoryRouter>);

  it('offers the full plan of a project without a link to Project Briefs', () => {
    expect(html).toContain('See the full plan');
    expect(html).not.toMatch(/\/tools\/build-briefs|Choose this one/);
  });

  it('opens every link in a new tab', () => {
    const links = html.match(/<a [^>]*>/g) ?? [];
    expect(links.length).toBeGreaterThan(2);
    for (const a of links) {
      expect(a).toMatch(/href="https:\/\//);
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
    }
  });

  it('the full plan pop-up opens its links in a new tab too', async () => {
    const brief = await loadFullBrief(BRIEF_LIST[0].id);
    const modal = renderToString(<MemoryRouter><BriefDetailModal brief={brief!} onClose={() => {}} /></MemoryRouter>);
    const links = modal.match(/<a [^>]*>/g) ?? [];
    expect(links.length).toBeGreaterThan(3);
    for (const a of links) expect(a).toContain('target="_blank"');
  });
});
