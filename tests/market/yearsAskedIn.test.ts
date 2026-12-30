import { describe, expect, it } from 'vitest';
import { extractRoleFacts, yearsAskedIn } from '../../scripts/market/roleFacts';

const min = (post: string) => yearsAskedIn('', post).yearsMin;

describe('years a job post asks for', () => {
  it.each([
    ['8+ years of hands-on experience in distributed systems', 8],
    ['6+ years in product management', 6],
    ['15+ years of overall experience, including 8+ years leading teams', 15],
    ['5+ years of management experience and 10+ years of overall experience in the industry', 10],
    ['Experience: 5-8 Years', 5],
    ['0-2 years of experience', 0],
  ])('%s', (post, years) => expect(min(post)).toBe(years));

  it('does not take the age of the company for the ask', () => {
    const about = 'Building on more than 30 years of investing experience, Acme seeks to deliver.';
    expect(min(about)).toBeUndefined();
    expect(min(`Requirements\n4+ years of hands-on experience in cloud infrastructure\nAbout Acme\n${about}`)).toBe(4);
    expect(extractRoleFacts('Software Engineer', `Python and SQL.\n${about}`, {}).facts?.yearsMin).toBeUndefined();
  });
});
