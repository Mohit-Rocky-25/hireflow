import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SITEMAP_ROUTES } from '../../vite.config';

const read = (p: string) => fs.readFileSync(p, 'utf8');

// The campus programs and action plan were removed on 23 Dec 2026 (owner decision): none of their
// figures was ever confirmed on an official page. The two calculators stayed.
describe('the calculators are reachable and the campus programs are gone', () => {
  it('the tool hub, the landing page, the menu and the sitemap lead to the calculators', () => {
    const hub = read('src/pages/tools/ToolsHubPage.tsx');
    for (const to of ['/tools/offer-calculator', '/tools/cgpa-calculator']) {
      expect(hub).toContain(`link: '${to}'`);
      expect(SITEMAP_ROUTES).toContain(to);
      expect(read('src/components/common/PublicNavbar.tsx')).toContain(`to: '${to}'`);
      expect(read('src/pages/tools/career-path/CareerPathHub.tsx')).toContain(`to: '${to}'`);
    }
    expect(read('src/features/landing/LandingStory.tsx')).toContain("to: '/tools/offer-calculator'");
  });

  it('no page links to the removed pages; only the redirects know the old addresses', () => {
    const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));
    const linking = files.filter((f) => /['"`]\/tools\/pathways/.test(read(`src/${f}`)));
    expect(linking.map((f) => f.replace(/\\/g, '/'))).toEqual(['App.tsx']);
    expect(SITEMAP_ROUTES.filter((r) => r.includes('pathways'))).toEqual([]);
  });

  it('does not hard-code the number of tools on the landing page', () => {
    expect(read('src/features/landing/LandingStory.tsx')).not.toMatch(/Six tools/);
  });
});
