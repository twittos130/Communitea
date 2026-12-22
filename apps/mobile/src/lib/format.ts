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
