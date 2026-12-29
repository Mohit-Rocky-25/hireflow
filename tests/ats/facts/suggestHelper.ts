import { suggestFor } from '../../../src/features/suggest/suggest';

export const pickSuggestionsForTest = (jobText: string) =>
  suggestFor({ roleTitle: 'Web Designer', jobText, resumeText: 'Built pages in HTML', year: 2026, needs: [{ label: 'HTML5', skillIds: ['html'], tag: 'required', level: 'project', quote: 'Good knowledge of HTML and CSS' }] }).certificates;
