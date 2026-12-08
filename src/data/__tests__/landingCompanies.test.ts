import { describe, it, expect } from 'vitest';
import { careers } from '../../careers-core';
import { LANDING_TOP_COMPANIES } from '../landingCompanies';

describe('landing company strip', () => {
  it('matches the first 24 companies of the careers catalogue', () => {
    const expected = careers.companies.list().slice(0, 24).map((c) => ({ id: c.id, name: c.name }));
    expect(LANDING_TOP_COMPANIES).toEqual(expected);
  });
});
