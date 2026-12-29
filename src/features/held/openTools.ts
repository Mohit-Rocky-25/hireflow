import { PLATFORM_DATA_META } from '../../data/meta';

const K = PLATFORM_DATA_META.catalogCounts;

/** What the public site leads with while the two tools are held back. */
export const OPEN_TOOLS = [
  { to: '/tools/build-briefs', name: 'Build Briefs', count: K.buildBriefs, unit: 'projects', note: `${K.buildBriefs} projects with steps, checks and a resume line` },
  { to: '/tools/credential-engine', name: 'Opportunities', count: K.opportunities, unit: 'programs', note: `${K.opportunities} certifications, contests and open source programs` },
  { to: '/tools/career-path', name: 'Careers', count: null, unit: '', note: 'Open jobs in India, company by company, and the skills they ask for' },
] as const;
