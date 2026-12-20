import { describe, expect, it } from 'vitest';

import { matchSlot, pairScore, type Candidate } from './index';

let n = 0;
function person(overrides: Partial<Candidate> = {}): Candidate {
  n += 1;
  return {
    id: `p${n}`,
    gender: n % 2 === 0 ? 'homme' : 'femme',
    queue: 'general',
    religionId: 'orthodoxe-copte',
    wantedReligionRoot: 'christianisme',
    countryCode: 'EG',
    languages: ['fr'],
    age: 30,
    ...overrides,
  };
}

const allIds = (r: ReturnType<typeof matchSlot>) => r.tables.flatMap((t) => t.memberIds);

describe('matchSlot', () => {
  it('forme une table de 6 avec 3 femmes et 3 hommes', () => {
    const people = [
      ...Array.from({ length: 3 }, () => person({ gender: 'femme' })),
      ...Array.from({ length: 3 }, () => person({ gender: 'homme' })),
    ];
    const result = matchSlot(people);
    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]!.memberIds).toHaveLength(6);
    expect(result.tables[0]!.warnings).toEqual([]);
    expect(result.unplaced).toEqual([]);
  });

  it('ne mélange jamais deux religions souhaitées différentes', () => {
    const chretiens = Array.from({ length: 6 }, () => person());
    const musulmans = Array.from({ length: 6 }, () =>
      person({ religionId: 'sunnite-malikite', wantedReligionRoot: 'islam', countryCode: 'MA' }),
    );
    const result = matchSlot([...chretiens, ...musulmans]);
    expect(result.tables).toHaveLength(2);
    for (const table of result.tables) {
      const roots = new Set(
        table.memberIds.map((id) => [...chretiens, ...musulmans].find((p) => p.id === id)!.wantedReligionRoot),
      );
      expect(roots.size).toBe(1);
    }
  });

  it('ne mélange jamais la file LGBT+ et la file générale', () => {
    const general = Array.from({ length: 6 }, () => person());
    const lgbt = Array.from({ length: 6 }, () => person({ queue: 'lgbt' }));
    const result = matchSlot([...general, ...lgbt]);
    const lgbtIds = new Set(lgbt.map((p) => p.id));
    for (const table of result.tables) {
      const inLgbt = table.memberIds.filter((id) => lgbtIds.has(id)).length;
      expect([0, table.memberIds.length]).toContain(inLgbt);
    }
  });

  it("n'impose pas l'équilibre femmes / hommes dans la file LGBT+", () => {
    const lgbt = Array.from({ length: 6 }, () => person({ queue: 'lgbt', gender: 'homme' }));
    const result = matchSlot(lgbt);
    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]!.memberIds).toHaveLength(6);
  });

  it('accepte un équilibre 4/2 plutôt que de laisser quelqu’un de côté', () => {
    const people = [
      ...Array.from({ length: 4 }, () => person({ gender: 'femme' })),
      ...Array.from({ length: 2 }, () => person({ gender: 'homme' })),
    ];
    const result = matchSlot(people);
    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]!.memberIds).toHaveLength(6);
    expect(result.tables[0]!.warnings).toContain('équilibre 4 femmes / 2 hommes');
  });

  it('ne place jamais à la même table deux personnes dont l’une a bloqué l’autre', () => {
    const a = person({ gender: 'femme' });
    const b = person({ gender: 'homme', blocked: [a.id] });
    const others = [
      ...Array.from({ length: 2 }, () => person({ gender: 'femme' })),
      ...Array.from({ length: 2 }, () => person({ gender: 'homme' })),
    ];
    const result = matchSlot([a, b, ...others]);
    for (const table of result.tables) {
      expect(table.memberIds.includes(a.id) && table.memberIds.includes(b.id)).toBe(false);
    }
  });

  it('exige au moins une langue commune à toute la table', () => {
    const hispanophones = Array.from({ length: 5 }, () => person({ countryCode: 'CO', languages: ['es'] }));
    const francophone = person({ countryCode: 'CO', languages: ['fr'] });
    const result = matchSlot([...hispanophones, francophone]);
    expect(allIds(result)).not.toContain(francophone.id);
  });

  it('annule en dessous de 4 personnes', () => {
    const result = matchSlot([person(), person(), person()]);
    expect(result.tables).toEqual([]);
    expect(result.unplaced).toHaveLength(3);
    expect(result.unplaced.every((u) => u.reason === 'pool-too-small')).toBe(true);
  });

  it('regroupe en priorité les personnes de même région', () => {
    const egypte = Array.from({ length: 6 }, () => person({ countryCode: 'EG' }));
    const colombie = Array.from({ length: 6 }, () =>
      person({ countryCode: 'CO', religionId: 'catholique-latin', languages: ['fr', 'es'] }),
    );
    const result = matchSlot([...egypte, ...colombie]);
    expect(result.tables).toHaveLength(2);
    const egypteIds = new Set(egypte.map((p) => p.id));
    for (const table of result.tables) {
      const fromEgypt = table.memberIds.filter((id) => egypteIds.has(id)).length;
      expect([0, 6]).toContain(fromEgypt);
    }
  });
});

describe('pairScore', () => {
  it('récompense la même région, la même confession et un âge proche', () => {
    const a = person({ countryCode: 'EG', religionId: 'orthodoxe-copte', age: 30 });
    const b = person({ countryCode: 'LB', religionId: 'orthodoxe-copte', age: 33 });
    expect(pairScore(a, b)).toBe(3 + 2 + 1);
  });

  it('pénalise les personnes déjà rencontrées, sauf envie mutuelle de se revoir', () => {
    const a = person();
    const b = person({ metBefore: [a.id] });
    const base = pairScore(person(), person());
    expect(pairScore(a, b)).toBe(base - 5);

    const c = person({ wantsToSeeAgain: [] });
    const d = person({ metBefore: [c.id], wantsToSeeAgain: [c.id] });
    c.wantsToSeeAgain = [d.id];
    expect(pairScore(c, d)).toBe(base + 2);
  });
});
