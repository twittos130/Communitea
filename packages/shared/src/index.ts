export * from './religions';
export * from './origins';

export type ActivityType = 'diner' | 'verre-cafe' | 'celebration' | 'sport';

export const ACTIVITIES: Record<ActivityType, string> = {
  diner: 'Dîner',
  'verre-cafe': 'Verre ou café',
  celebration: 'Célébration religieuse',
  sport: 'Sport',
};

/** Libellés courts, pour les pastilles et les petits espaces. */
export const ACTIVITY_SHORT: Record<ActivityType, string> = {
  diner: 'Dîner',
  'verre-cafe': 'Café',
  celebration: 'Célébration',
  sport: 'Sport',
};

/** File d'attente du matching : générale ou LGBT+. Jamais affichée aux autres membres. */
export type Queue = 'general' | 'lgbt';

export type Gender = 'femme' | 'homme';

/** Taille idéale d'une table, et minimum en dessous duquel la sortie est annulée. */
export const TABLE_SIZE = 6;
export const TABLE_MIN_SIZE = 4;
export * from './dates';
export * from './countdown';

/** Les réservations ferment 48 h avant la sortie : le matching forme alors les tables. */
export const BOOKING_CLOSES_HOURS = 48;

/** Prix de l'abonnement, affiché dans l'appli (le montant facturé est défini dans Stripe). */
export const SUBSCRIPTION_PRICE_LABEL = '4,99 € par mois';
export * from './questions';

/** Options d'un lieu partenaire (régimes alimentaires, ambiance), affichées aux membres placés. */
export type VenueOption = 'halal' | 'casher' | 'sans-alcool' | 'vegetarien';

export const VENUE_OPTIONS: Record<VenueOption, string> = {
  halal: 'Halal',
  casher: 'Casher',
  'sans-alcool': 'Sans alcool',
  vegetarien: 'Végétarien',
};
