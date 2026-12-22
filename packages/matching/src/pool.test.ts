import { describe, expect, it } from 'vitest';

import { matchEvent, summarize, toCandidate, type PoolRow } from './pool';

let n = 0;
function row(overrides: Partial<PoolRow> = {}): PoolRow {
  n += 1;
  return {
    id: `u${n}`,
    gender: n % 2 === 0 ? 'homme' : 'femme',
    queue: 'general',
    religion_id: 'catholique',
    wanted_religion_root: 'christianisme',
    country_code: 'CO',
    languages: ['fr', 'es'],
    age: 30,
    blocked: null,
    met_before: null,
    ...overrides,
  };
}

describe('toCandidate', () => {
  it('convertit une ligne de la base et ignore les langues inconnues', () => {
    const c = toCandidate(row({ id: 'x', languages: ['fr', 'klingon'], blocked: ['y'] }));
    expect(c).toMatchObject({ id: 'x', languages: ['fr'], blocked: ['y'], metBefore: [] });
  });
});

describe('matchEvent', () => {
  it('respecte les blocages venant de la base', () => {
    const rows = Array.from({ length: 6 }, () => row());
    rows[0]!.blocked = [rows[1]!.id];
    const result = matchEvent(rows);
    for (const t of result.tables) expect(t.memberIds.includes(rows[0]!.id) && t.memberIds.includes(rows[1]!.id)).toBe(false);
  });

  it('évite de réunir des personnes qui se sont déjà rencontrées', () => {
    // 12 personnes, deux tables : les 6 qui ont déjà dîné ensemble sont réparties.
    const rows = Array.from({ length: 12 }, () => row());
    const previous = rows.slice(0, 6).map((r) => r.id);
    for (const r of rows.slice(0, 6)) r.met_before = previous.filter((id) => id !== r.id);
    const result = matchEvent(rows);
    expect(result.tables).toHaveLength(2);
    for (const t of result.tables) expect(t.memberIds.filter((id) => previous.includes(id)).length).toBeLessThan(6);
  });

  it('réunit de préférence deux personnes qui veulent se revoir', () => {
    // 12 personnes déjà rencontrées deux à deux : seules a et b se sont choisies mutuellement.
    const rows = Array.from({ length: 12 }, () => row());
    const all = rows.map((r) => r.id);
    for (const r of rows) r.met_before = all.filter((id) => id !== r.id);
    const [a, b] = [rows[0]!, rows[7]!];
    a.wants_to_see_again = [b.id];
    b.wants_to_see_again = [a.id];
    const result = matchEvent(rows);
    const tableOfA = result.tables.find((t) => t.memberIds.includes(a.id))!;
    expect(tableOfA.memberIds).toContain(b.id);
  });

  it('ne produit aucun texte sensible dans le résumé journalisable', () => {
    const summary = summarize(matchEvent(Array.from({ length: 7 }, () => row())));
    expect(summary).toEqual({ tables: 1, placed: 6, unplaced: 1 });
    expect(JSON.stringify(summary)).not.toMatch(/christ|catholique|general|lgbt/);
  });
});
