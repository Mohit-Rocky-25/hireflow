import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SITEMAP_ROUTES } from '../../vite.config';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('Pathways and TalentLens are reachable (D5)', () => {
  it('both tool hubs link Pathways, and Spruce links TalentLens', () => {
    expect(read('src/pages/tools/ToolsHubPage.tsx')).toMatch(/link: '\/tools\/pathways'/);
    const spruce = read('src/designs/spruce/pages/ToolsHubPage.tsx');
    expect(spruce).toMatch(/link: '\/tools\/pathways'/);
    expect(spruce).toMatch(/link: '\/demo'/);
    expect(spruce).not.toMatch(/Gap-Driven Generation|Generate production engineering briefs/);
  });

  it('lists Pathways in the sitemap and points the landing campus-programs card at it', () => {
    expect(SITEMAP_ROUTES).toContain('/tools/pathways');
    expect(read('src/features/landing/premium/Sections.tsx')).toMatch(/name: 'Pathways', to: '\/tools\/pathways'/);
  });

  it('does not hard-code the number of tools on the landing page', () => {
    expect(read('src/features/landing/premium/Sections.tsx')).not.toMatch(/Six tools/);
  });
});
