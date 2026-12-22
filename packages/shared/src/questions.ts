/**
 * Question du jour, épinglée en haut du groupe de chaque table.
 *
 * Pour briser la glace avec chaleur et respect : on parle de racines, de souvenirs, de goûts.
 * Jamais de question sur la pratique religieuse, l'orientation, la politique ou l'argent.
 */
export const ICEBREAKERS: readonly string[] = [
  'Quel plat de votre enfance vous ramène immédiatement chez vous ?',
  'Quelle expression de votre langue d’origine aimeriez-vous que tout le monde connaisse ?',
  'Quel est le dernier endroit de Paris qui vous a surpris ?',
  'Quelle fête de famille attendez-vous le plus chaque année ?',
  'Si vous deviez faire découvrir une seule chanson de votre pays, laquelle choisiriez-vous ?',
  'Quel conseil d’un grand-parent vous accompagne encore aujourd’hui ?',
  'Quel voyage vous a le plus changé ?',
  'Quelle est votre adresse préférée pour un bon repas à Paris ?',
  'Qu’est-ce qui vous fait vous sentir chez vous, où que vous soyez ?',
  'Quel talent caché personne ne vous soupçonne ?',
  'Quelle tradition aimeriez-vous transmettre un jour ?',
  'Quel livre ou film vous a donné envie de partir à l’aventure ?',
  'Quel est votre meilleur souvenir d’été ?',
  'Qu’est-ce qui vous a amené à Paris, ou vous y retient ?',
];

/** Même question pour toute la table un jour donné, différente d'une table à l'autre. */
export function questionOfTheDay(tableId: string, day: Date = new Date()): string {
  const dayKey = day.toISOString().slice(0, 10);
  let h = 2166136261;
  for (const ch of `${tableId}|${dayKey}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return ICEBREAKERS[(h >>> 0) % ICEBREAKERS.length]!;
}
