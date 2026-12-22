import { describe, expect, it } from 'vitest';

import { ICEBREAKERS, questionOfTheDay } from './questions';

describe('questionOfTheDay', () => {
  it('donne la même question à toute la table le même jour', () => {
    const day = new Date('2027-01-08T18:00:00Z');
    expect(questionOfTheDay('table-a', day)).toBe(questionOfTheDay('table-a', new Date('2027-01-08T21:00:00Z')));
  });

  it('varie selon les tables et les jours', () => {
    const tables = Array.from({ length: 30 }, (_, i) => questionOfTheDay(`t${i}`, new Date('2027-01-08')));
    expect(new Set(tables).size).toBeGreaterThan(5);
  });

  it('ne pose jamais de question sur la religion, l’orientation ou la politique', () => {
    for (const q of ICEBREAKERS) expect(q).not.toMatch(/relig|prière|foi|orientation|sexu|politi|vote|salaire|argent/i);
  });
});
