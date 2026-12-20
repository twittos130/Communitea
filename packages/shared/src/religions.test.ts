import { describe, expect, it } from 'vitest';

import { COUNTRIES, REGIONS } from './origins';
import { flattenReligions, religionChildren, religionPath } from './religions';

describe('arbre des religions', () => {
  it('a des identifiants uniques', () => {
    const ids = flattenReligions().map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('donne le chemin complet d’une branche précise', () => {
    expect(religionPath('orthodoxe-copte').map((r) => r.label)).toEqual([
      'Chrétien',
      'Orthodoxe',
      'Orthodoxe oriental',
      'Copte orthodoxe',
    ]);
  });

  it('rattache chaque nœud à sa racine', () => {
    for (const r of flattenReligions()) {
      expect(religionPath(r.id)[0]!.id).toBe(r.rootId);
    }
  });

  it('propose les grandes religions au premier niveau', () => {
    expect(religionChildren(null).map((r) => r.id)).toContain('christianisme');
    expect(religionChildren('christianisme').map((r) => r.id)).toEqual(['catholique', 'orthodoxe', 'protestant']);
  });
});

describe('pays et régions', () => {
  it('rattache chaque pays à une région existante, une seule fois', () => {
    const regionIds = new Set(REGIONS.map((r) => r.id));
    const codes = COUNTRIES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of COUNTRIES) expect(regionIds.has(c.region)).toBe(true);
  });
});
