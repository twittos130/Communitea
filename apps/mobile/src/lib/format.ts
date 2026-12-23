/** Dates en français, à l'heure de Paris (ville de lancement). */
const TZ = 'Europe/Paris';

const dayLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: TZ });
const dayShort = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ });
const hourParts = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit', timeZone: TZ });

/** « 20 h » ou « 20 h 30 ». */
export function formatHour(date: Date): string {
  const parts = hourParts.formatToParts(date);
  const h = parts.find((p) => p.type === 'hour')?.value ?? '';
  const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return m === '00' ? `${Number(h)}\u00a0h` : `${Number(h)}\u00a0h\u00a0${m}`;
}

/** « jeudi, 20 h » */
export function formatDayAndHour(date: Date): string {
  return `${dayLong.format(date)}, ${formatHour(date)}`;
}

/** « jeu. 9 janv., 20 h » */
export function formatShortDate(date: Date): string {
  return `${dayShort.format(date)}, ${formatHour(date)}`;
}

/** « Bonjour » jusqu'à 18 h, « Bonsoir » ensuite. */
export function greeting(now: Date = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', hourCycle: 'h23', timeZone: TZ }).format(now));
  return h >= 18 || h < 4 ? 'Bonsoir' : 'Bonjour';
}

const parisParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * « 08/01/2027 » + « 20:00 » saisis à l'heure de Paris → instant exact, ou null si la saisie est invalide.
 * Tient compte de l'heure d'été.
 */
export function parseParisDateTime(date: string, time: string): Date | null {
  const d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(date.trim());
  const t = /^(\d{1,2})[:h](\d{2})$/.exec(time.trim());
  if (!d || !t) return null;
  const [day, month, year, hour, minute] = [d[1], d[2], d[3], t[1], t[2]].map(Number) as [number, number, number, number, number];
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;

  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const p = Object.fromEntries(parisParts.formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const asParis = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  const result = new Date(guess - (asParis - guess));
  // Rejette les dates impossibles (31/02…).
  const check = Object.fromEntries(parisParts.formatToParts(result).map((x) => [x.type, x.value]));
  if (Number(check.day) !== day || Number(check.month) !== month) return null;
  return result;
}

/** Inverse de parseParisDateTime : « JJ/MM/AAAA » et « HH:MM », à l'heure de Paris (pour pré-remplir un formulaire). */
export function splitParisDateTime(date: Date): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: TZ,
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('day')}/${get('month')}/${get('year')}`, time: `${get('hour')}:${get('minute')}` };
}
