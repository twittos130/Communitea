import { describe, expect, it } from 'vitest';

import { ageOn, formatBirthDateInput, parseFrenchDate } from './dates';

describe('formatBirthDateInput', () => {
  it('place les / au fur et à mesure', () => {
    expect(formatBirthDateInput('0')).toBe('0');
    expect(formatBirthDateInput('05')).toBe('05');
    expect(formatBirthDateInput('053')).toBe('05/3');
    expect(formatBirthDateInput('0503')).toBe('05/03');
    expect(formatBirthDateInput('05031')).toBe('05/03/1');
    expect(formatBirthDateInput('05031994')).toBe('05/03/1994');
  });

  it('ignore tout ce qui n’est pas un chiffre et coupe à 8 chiffres', () => {
    expect(formatBirthDateInput('05/03/1994')).toBe('05/03/1994');
    expect(formatBirthDateInput('05-03-1994')).toBe('05/03/1994');
    expect(formatBirthDateInput('05 03 1994 7')).toBe('05/03/1994');
    expect(formatBirthDateInput('')).toBe('');
  });

  it('laisse effacer le / avec la touche retour', () => {
    // Le champ contenait « 05/0 », la personne efface le 0 : le champ envoie « 05/ ».
    // On doit obtenir « 05 » (et non « 05/ »), sinon le / revient à chaque effacement.
    expect(formatBirthDateInput('05/')).toBe('05');
    expect(formatBirthDateInput('05/03/')).toBe('05/03');
  });
});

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
