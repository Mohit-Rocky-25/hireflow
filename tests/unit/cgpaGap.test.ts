import { describe, expect, it } from 'vitest';
import { cgpaGap } from '../../src/lib/cgpaGap';

describe('CGPA calculator', () => {
  it('works out the average needed: 6.5 after 4 of 8 semesters, target 7.5', () => {
    expect(cgpaGap(6.5, 4, 8, 7.5)).toEqual({ kind: 'possible', needed: 8.5, left: 4 });
  });

  it('says when no marks can reach the target, and the best that is left', () => {
    expect(cgpaGap(5, 6, 8, 7)).toEqual({ kind: 'impossible', needed: 13, best: 6.25 });
  });

  it('says when the target is already met, and what keeps it', () => {
    expect(cgpaGap(8, 4, 8, 7)).toEqual({ kind: 'reached', keep: 6 });
    expect(cgpaGap(9.5, 7, 8, 6)).toEqual({ kind: 'reached', keep: 0 });
  });

  it('a needed average of exactly 10 is still possible', () => {
    expect(cgpaGap(6, 4, 8, 8)).toEqual({ kind: 'possible', needed: 10, left: 4 });
  });

  it('has nothing to work out once every semester is finished', () => {
    expect(cgpaGap(6.9, 8, 8, 7)).toEqual({ kind: 'done' });
    expect(cgpaGap(7.2, 8, 8, 7)).toEqual({ kind: 'reached', keep: 7.2 });
  });
});
