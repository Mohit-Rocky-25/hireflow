import { describe, expect, it } from 'vitest';
import { readYearsAsk } from '@/features/ats/v6/yearsAsk';

const years = (post: string) => { const a = readYearsAsk(post).ask; return a ? [a.min, a.max] : null; };

describe('years in a post that lost its line breaks', () => {
  it('reads them after a college, a client or a company was named', () => {
    expect(years('QA Engineer\nBachelor in Engineering from a reputed college or university 2 to 4 years of experience in manual testing')).toEqual([2, 4]);
    expect(years('Tester\nWe have an urgent opening with one of our clients, a CMM Level 5 company Experience: 4 - 6 Years Location: Pune')).toEqual([4, 6]);
    expect(years('Admin\nOur client is a leading company in banking. Candidate needs 3 to 6 years of experience in Linux.')).toEqual([3, 6]);
  });
  it('still leaves out the company\'s own years', () => {
    expect(years('Developer\nAcme is a company with 12 years of experience in payments.')).toBeNull();
    expect(years('Developer\nAcme Group is a leading provider of telecom services. With over 10 years experience, the group has a proven record.')).toBeNull();
    expect(years('Developer\nOur team brings 13 years of experience to every project.')).toBeNull();
  });
});
