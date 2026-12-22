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
/** Au-delà, la date est sûrement une faute de frappe (année 1920 pour 2002, par exemple). */
export const MAX_AGE = 120;

/**
 * Met en forme ce que la personne tape dans le champ « Date de naissance » : garde seulement les
 * chiffres (8 au plus) et place les « / » pour obtenir JJ/MM/AAAA. Appelée à chaque frappe avec le
 * contenu complet du champ, et le résultat remplace ce contenu.
 */
export function formatBirthDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4);
  // Le « / » n'apparaît qu'avec le chiffre suivant : ainsi la touche retour peut l'effacer.
  if (digits.length <= 2) return day;
  if (digits.length <= 4) return `${day}/${month}`;
  return `${day}/${month}/${year}`;
}
