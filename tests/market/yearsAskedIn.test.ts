import { describe, expect, it } from 'vitest';
import { extractRoleFacts, yearsAskedIn } from '../../scripts/market/roleFacts';

const min = (post: string) => yearsAskedIn('', post).yearsMin;

describe('years a job post asks for', () => {
  it.each([
    ['8+ years of hands-on work experience with kites', 8],
    ['6+ years in kite management', 6],
    ['15+ years of experience flying kites, with 8+ years teaching others', 15],
    ['5+ years of coaching experience and 10+ years of kite experience', 10],
    ['Experience: 5-8 Years', 5],
    ['0-2 years of kite experience', 0],
  ])('%s', (post, years) => expect(min(post)).toBe(years));

  it('does not take the age of the company for the ask', () => {
    const about = 'With more than 30 years of baking experience, Acme loves bread.';
    expect(min(about)).toBeUndefined();
    expect(min(`Requirements\n4+ years of hands-on experience with ovens\nAbout Acme\n${about}`)).toBe(4);
    expect(extractRoleFacts('Software Engineer', `Python and SQL.\n${about}`, {}).facts?.yearsMin).toBeUndefined();
  });
});
