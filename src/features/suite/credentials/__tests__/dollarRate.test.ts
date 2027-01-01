import { describe, expect, it } from 'vitest';
import { ALL_OPPORTUNITIES } from '../data/opportunitiesData';
import { withCurrentRate } from '../data/catalogNormalize';
import { USD_TO_INR_EXCHANGE_RATE } from '../types';

describe('rupee amounts worked out from a dollar fee', () => {
  it('use the one rate, and leave other amounts alone', () => {
    expect(withCurrentRate('$100 (~₹8,680) + tax')).toBe(`$100 (~₹${Math.round(100 * USD_TO_INR_EXCHANGE_RATE).toLocaleString('en-IN')}) + tax`);
    for (const same of ['₹4,999', '$100 (~₹20,000 with travel)', 'about $750 (~₹65k)']) expect(withCurrentRate(same)).toBe(same);
  });

  it('agree everywhere in the catalogue', () => {
    const wrong: string[] = [];
    for (const o of ALL_OPPORTUNITIES) {
      for (const m of JSON.stringify(o).matchAll(/\$\s?([\d,]+(?:\.\d+)?)[^$₹]{0,12}~\s?₹\s?([\d,]+)/g)) {
        const rate = Number(m[2].replace(/,/g, '')) / Number(m[1].replace(/,/g, ''));
        if (rate > 80 && Math.abs(rate / USD_TO_INR_EXCHANGE_RATE - 1) > 0.02 && rate < 110) wrong.push(`${o.id}: ${m[0]}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});
