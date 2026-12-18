// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { judgeFinding, numbersIn, quoteInText, valueInQuote } from '../../scripts/pathways/confirmCore';

const page = {
  url: 'https://example.gov.in/rates',
  text: 'Income up to Rs. 4 lakh: Nil.\nEmployees contribute 12% of wages.\nThe wage ceiling is ₹25,000 per month.\nCandidates may have a gap of up to 2 years.',
};

describe('numbers on official pages', () => {
  it('reads lakh, percent, Indian commas and years', () => {
    expect(numbersIn('Rs. 4 lakh')).toContain(400000);
    expect(numbersIn('12%')).toContain(0.12);
    expect(numbersIn('₹25,000 per month')).toContain(25000);
    expect(numbersIn('2 years')).toContain(24);
    expect(numbersIn('12 per cent')).toContain(0.12);
  });
});

describe('a fact is confirmed only by the fetched page', () => {
  it('confirms when the quote is on the page and states the value', () => {
    const r = judgeFinding(25000, { rowId: 'x', stated: true, page: 1, quote: 'The wage ceiling is ₹25,000 per month' }, [page]);
    expect(r).toMatchObject({ status: 'confirmed', url: page.url });
  });

  it('reports a different value instead of confirming', () => {
    const r = judgeFinding(15000, { rowId: 'x', stated: true, page: 1, quote: 'The wage ceiling is ₹25,000 per month', value: '25000' }, [page]);
    expect(r.status).toBe('differs');
  });

  it('rejects a quote the page does not contain, even if the AI says so', () => {
    const r = judgeFinding(15000, { rowId: 'x', stated: true, page: 1, quote: 'The wage ceiling is ₹15,000 per month' }, [page]);
    expect(r.status).toBe('not_stated');
  });

  it('treats no loaded page as unavailable and no finding as not stated', () => {
    expect(judgeFinding(1, { rowId: 'x', stated: true, quote: 'anything at all here' }, []).status).toBe('page_unavailable');
    expect(judgeFinding(1, undefined, [page]).status).toBe('not_stated');
    expect(judgeFinding(1, { rowId: 'x', stated: false }, [page]).status).toBe('not_stated');
  });

  it('matches rates written as percentages and gaps written in years', () => {
    expect(valueInQuote(0.12, 'Employees contribute 12% of wages')).toBe(true);
    expect(valueInQuote(24, 'a gap of up to 2 years')).toBe(true);
    expect(valueInQuote(400000, 'Income up to Rs. 4 lakh: Nil')).toBe(true);
    expect(quoteInText('employees  contribute 12%', page.text)).toBe(true);
  });

  it('needs every listed item for a list value', () => {
    expect(valueInQuote(['B.E.', 'B.Tech'], 'Open to B.E. and B.Tech graduates')).toBe(true);
    expect(valueInQuote(['B.E.', 'MCA'], 'Open to B.E. and B.Tech graduates')).toBe(false);
  });
});
