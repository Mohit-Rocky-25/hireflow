import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SITEMAP_ROUTES } from '../../vite.config';

const read = (p: string) => fs.readFileSync(p, 'utf8');

// The campus programs and action plan were removed on 23 Dec 2026 (owner decision): none of their
// figures was ever confirmed on an official page. The two calculators stayed.
describe('the calculators are reachable and the campus programs are gone', () => {
  it('the tool hub, the menu, Career Path and the sitemap lead to the calculators', () => {
    const hub = read('src/pages/tools/ToolsHubPage.tsx');
    for (const to of ['/tools/offer-calculator', '/tools/cgpa-calculator']) {
      expect(hub).toContain(`link: '${to}'`);
      expect(SITEMAP_ROUTES).toContain(to);
      expect(read('src/components/common/PublicNavbar.tsx')).toContain(`to: '${to}'`);
      expect(read('src/pages/tools/career-path/CareerPathHub.tsx')).toContain(`to: '${to}'`);
    }
  });

  it('no page links to the removed pages; only the redirects know the old addresses', () => {
    const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));
    const linking = files.filter((f) => /['"`]\/tools\/pathways/.test(read(`src/${f}`)));
    expect(linking.map((f) => f.replace(/\\/g, '/'))).toEqual(['App.tsx']);
    expect(SITEMAP_ROUTES.filter((r) => r.includes('pathways'))).toEqual([]);
  });

  it('keeps the tool grid off the landing page (removed 24 Dec 2026, owner decision); the tool hub lists every tool', () => {
    const landing = read('src/features/landing/LandingStory.tsx');
    expect(landing).not.toMatch(/TOOLKIT|lp-tools|tools and My Space, all linked/);
    expect(read('src/pages/LandingPage.tsx')).toContain('to="/tools"');
  });
});
