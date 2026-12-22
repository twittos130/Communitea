import { describe, expect, it } from 'vitest';

import { countdown, countdownLabel } from './countdown';

const now = new Date('2027-01-07T20:00:00Z');
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

describe('countdown', () => {
  it('découpe le temps restant en jours, heures et minutes', () => {
    expect(countdown(later(46 * 60 + 14), now)).toEqual({ days: 1, hours: 22, minutes: 14, totalHours: 46, started: false });
  });

  it('signale une sortie commencée', () => {
    expect(countdown(later(-5), now).started).toBe(true);
    expect(countdown(now, now).started).toBe(true);
  });
});

describe('countdownLabel', () => {
  it('compte en minutes sous une heure', () => {
    expect(countdownLabel(later(12), now)).toBe('dans 12 min');
    expect(countdownLabel(later(0.5), now)).toBe('dans 1 min');
  });

  it('compte en heures jusqu’à 72 heures', () => {
    expect(countdownLabel(later(46 * 60 + 14), now)).toBe('dans 46\u00a0h');
    expect(countdownLabel(later(71 * 60 + 59), now)).toBe('dans 71\u00a0h');
  });

  it('compte en jours au-delà, arrondi au plus proche', () => {
    expect(countdownLabel(later(4 * 24 * 60 + 13 * 60), now)).toBe('dans 5\u00a0jours');
    expect(countdownLabel(later(4 * 24 * 60 + 2 * 60), now)).toBe('dans 4\u00a0jours');
  });

  it('indique une sortie en cours', () => {
    expect(countdownLabel(later(-1), now)).toBe('en cours');
  });
});
