import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SITEMAP_ROUTES } from '../../vite.config';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('Pathways and TalentLens are reachable (D5)', () => {
  it('the tool hub links Pathways', () => {
    expect(read('src/pages/tools/ToolsHubPage.tsx')).toMatch(/link: '\/tools\/pathways'/);
  });

  it('lists Pathways in the sitemap and points the landing campus-programs card at it', () => {
    expect(SITEMAP_ROUTES).toContain('/tools/pathways');
    expect(read('src/features/landing/LandingStory.tsx')).toMatch(/name: 'Pathways', to: '\/tools\/pathways'/);
  });

  it('does not hard-code the number of tools on the landing page', () => {
    expect(read('src/features/landing/LandingStory.tsx')).not.toMatch(/Six tools/);
  });
});
