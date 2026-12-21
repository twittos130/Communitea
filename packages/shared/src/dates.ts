/**
 * Lit une date saisie au format JJ/MM/AAAA et la renvoie au format ISO (AAAA-MM-JJ),
 * ou null si la date n'existe pas (ex. 31/02/2000).
 */
export function parseFrenchDate(input: string): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(input.trim());
  if (!match) return null;
  const [, d, m, y] = match;
  const day = Number(d);
  const month = Number(m);
  const year = Number(y);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Âge en années révolues à la date `today` (ISO), pour une date de naissance ISO. */
export function ageOn(birthDateIso: string, todayIso: string): number {
  const [by, bm, bd] = birthDateIso.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = todayIso.split('-').map(Number) as [number, number, number];
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

export const MIN_AGE = 18;
