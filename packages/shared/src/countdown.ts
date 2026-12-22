/**
 * Temps restant avant une sortie, pour le compte à rebours de l'accueil
 * et de l'écran « Votre table ».
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export type Countdown = {
  days: number;
  hours: number;
  minutes: number;
  /** Heures pleines restantes, tous jours confondus (ex. 46 pour 1 j 22 h). */
  totalHours: number;
  /** Vrai quand la sortie a commencé ou est passée. */
  started: boolean;
};

export function countdown(target: Date, now: Date = new Date()): Countdown {
  const ms = target.getTime() - now.getTime();
  if (ms <= 0) return { days: 0, hours: 0, minutes: 0, totalHours: 0, started: true };
  return {
    days: Math.floor(ms / DAY),
    hours: Math.floor((ms % DAY) / HOUR),
    minutes: Math.floor((ms % HOUR) / MINUTE),
    totalHours: Math.floor(ms / HOUR),
    started: false,
  };
}

/**
 * Libellé court pour une pastille : « dans 12 min », « dans 46 h », « dans 5 jours ».
 * Au-delà de 72 heures, on compte en jours.
 */
export function countdownLabel(target: Date, now: Date = new Date()): string {
  const c = countdown(target, now);
  if (c.started) return 'en cours';
  if (c.totalHours < 1) return `dans ${Math.max(c.minutes, 1)} min`;
  if (c.totalHours < 72) return `dans ${c.totalHours}\u00a0h`;
  const days = c.days + (c.hours >= 12 ? 1 : 0);
  return `dans ${days}\u00a0jours`;
}
