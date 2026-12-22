import { describe, it, expect } from 'vitest';
import { extractSeniorityLevel } from '../../scripts/market/sync-live-jobs';

// D12 (owner decision): an explicit title word wins; otherwise the years the post asks for
// (Entry if the minimum is 1 or less, Mid if 4 or less, else Senior); otherwise Unspecified.
describe('extractSeniorityLevel', () => {
  it.each([
    ['Software Engineer Intern', undefined, 'Intern'],
    ['SDE 1', undefined, 'Entry / Fresher'],
    ['SDE-1, Backend', undefined, 'Entry / Fresher'],
    ['Software Engineer 1', undefined, 'Entry / Fresher'],
    ['Engineer I', undefined, 'Entry / Fresher'],
    ['University Graduate - Software Engineer', undefined, 'Entry / Fresher'],
    ['Campus Hire 2026 - Developer', undefined, 'Entry / Fresher'],
    ['2026 Batch Software Engineer', undefined, 'Entry / Fresher'],
    ['Associate SDE', undefined, 'Entry / Fresher'],
    ['Associate Software Engineer', 1, 'Entry / Fresher'],
    // Banks call people with years of experience "Associate", so the years decide from 3 up.
    ['Associate, Software Engineering', 3, 'Mid-Level'],
    ['Senior Software Engineer', 0, 'Senior'],
    ['Staff Engineer', undefined, 'Staff'],
    ['Software Engineer II', undefined, 'Mid-Level'],
    ['Software Engineer', 0, 'Entry / Fresher'],
    ['Software Engineer', 1, 'Entry / Fresher'],
    ['Software Engineer', 2, 'Mid-Level'],
    ['Software Engineer', 4, 'Mid-Level'],
    ['Software Engineer', 5, 'Senior'],
    ['Software Engineer', undefined, 'Unspecified'],
    ['Backend Developer', undefined, 'Unspecified'],
  ] as const)('%s (min years %s) -> %s', (title, years, want) => {
    expect(extractSeniorityLevel(title, years)).toBe(want);
  });
});
