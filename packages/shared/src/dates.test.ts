import { describe, expect, it } from 'vitest';

import { ageOn, parseFrenchDate } from './dates';

describe('parseFrenchDate', () => {
  it('lit une date JJ/MM/AAAA', () => {
    expect(parseFrenchDate('05/03/1994')).toBe('1994-03-05');
    expect(parseFrenchDate(' 5/3/1994 ')).toBe('1994-03-05');
  });

  it('refuse une date qui n’existe pas ou mal écrite', () => {
    expect(parseFrenchDate('31/02/2000')).toBeNull();
    expect(parseFrenchDate('1994-03-05')).toBeNull();
    expect(parseFrenchDate('')).toBeNull();
  });
});

describe('ageOn', () => {
  it('compte les années révolues', () => {
    expect(ageOn('2008-12-21', '2026-12-21')).toBe(18);
    expect(ageOn('2008-12-22', '2026-12-21')).toBe(17);
  });
});
