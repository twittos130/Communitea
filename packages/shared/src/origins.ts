/**
 * Régions d'origine larges, utilisées au démarrage quand les communautés sont petites.
 * Le pays exact de chaque membre reste stocké : on pourra ouvrir des sous-régions
 * (ex. « Liban ») sans toucher aux profils.
 */
export type RegionId =
  | 'amerique-latine-hispanophone'
  | 'lusophones'
  | 'maghreb'
  | 'moyen-orient'
  | 'afrique-ouest'
  | 'afrique-centrale-est'
  | 'europe-est-balkans'
  | 'asie-sud'
  | 'europe-ouest';

export type Region = {
  id: RegionId;
  label: string;
  /**
   * Langue que tous les membres d'une même table doivent parler quand on
   * regroupe sur cette région (ex. espagnol pour l'Amérique latine).
   */
  requiredLanguage?: LanguageCode;
};

export type LanguageCode = 'fr' | 'en' | 'es' | 'pt' | 'ar' | 'tr' | 'ro' | 'ru' | 'wo' | 'am' | 'hi' | 'ur';

export const LANGUAGES: Record<LanguageCode, string> = {
  fr: 'Français',
  en: 'Anglais',
  es: 'Espagnol',
  pt: 'Portugais',
  ar: 'Arabe',
  tr: 'Turc',
  ro: 'Roumain',
  ru: 'Russe',
  wo: 'Wolof',
  am: 'Amharique',
  hi: 'Hindi',
  ur: 'Ourdou',
};

export const REGIONS: Region[] = [
  { id: 'amerique-latine-hispanophone', label: 'Amérique latine hispanophone', requiredLanguage: 'es' },
  { id: 'lusophones', label: 'Brésil et pays lusophones', requiredLanguage: 'pt' },
  { id: 'maghreb', label: 'Maghreb' },
  { id: 'moyen-orient', label: 'Moyen-Orient' },
  { id: 'afrique-ouest', label: "Afrique de l'Ouest" },
  { id: 'afrique-centrale-est', label: "Afrique centrale et de l'Est" },
  { id: 'europe-est-balkans', label: "Europe de l'Est et Balkans" },
  { id: 'asie-sud', label: 'Asie du Sud' },
  { id: 'europe-ouest', label: "Europe de l'Ouest" },
];

/** Régions voisines, utilisées pour élargir une table qui ne se remplit pas. */
export const NEIGHBOUR_REGIONS: Record<RegionId, RegionId[]> = {
  'amerique-latine-hispanophone': ['lusophones'],
  lusophones: ['amerique-latine-hispanophone'],
  maghreb: ['moyen-orient'],
  'moyen-orient': ['maghreb'],
  'afrique-ouest': ['afrique-centrale-est'],
  'afrique-centrale-est': ['afrique-ouest'],
  'europe-est-balkans': ['europe-ouest'],
  'asie-sud': [],
  'europe-ouest': ['europe-est-balkans'],
};

export type Country = {
  /** Code ISO 3166-1 alpha-2 */
  code: string;
  label: string;
  region: RegionId;
};

/** Liste de départ, à compléter. */
export const COUNTRIES: Country[] = [
  { code: 'AR', label: 'Argentine', region: 'amerique-latine-hispanophone' },
  { code: 'BO', label: 'Bolivie', region: 'amerique-latine-hispanophone' },
  { code: 'CL', label: 'Chili', region: 'amerique-latine-hispanophone' },
  { code: 'CO', label: 'Colombie', region: 'amerique-latine-hispanophone' },
  { code: 'CU', label: 'Cuba', region: 'amerique-latine-hispanophone' },
  { code: 'DO', label: 'République dominicaine', region: 'amerique-latine-hispanophone' },
  { code: 'EC', label: 'Équateur', region: 'amerique-latine-hispanophone' },
  { code: 'MX', label: 'Mexique', region: 'amerique-latine-hispanophone' },
  { code: 'PE', label: 'Pérou', region: 'amerique-latine-hispanophone' },
  { code: 'VE', label: 'Venezuela', region: 'amerique-latine-hispanophone' },
  { code: 'BR', label: 'Brésil', region: 'lusophones' },
  { code: 'PT', label: 'Portugal', region: 'lusophones' },
  { code: 'CV', label: 'Cap-Vert', region: 'lusophones' },
  { code: 'AO', label: 'Angola', region: 'lusophones' },
  { code: 'DZ', label: 'Algérie', region: 'maghreb' },
  { code: 'MA', label: 'Maroc', region: 'maghreb' },
  { code: 'TN', label: 'Tunisie', region: 'maghreb' },
  { code: 'LY', label: 'Libye', region: 'maghreb' },
  { code: 'EG', label: 'Égypte', region: 'moyen-orient' },
  { code: 'IQ', label: 'Irak', region: 'moyen-orient' },
  { code: 'JO', label: 'Jordanie', region: 'moyen-orient' },
  { code: 'LB', label: 'Liban', region: 'moyen-orient' },
  { code: 'PS', label: 'Palestine', region: 'moyen-orient' },
  { code: 'SY', label: 'Syrie', region: 'moyen-orient' },
  { code: 'TR', label: 'Turquie', region: 'moyen-orient' },
  { code: 'IR', label: 'Iran', region: 'moyen-orient' },
  { code: 'AM', label: 'Arménie', region: 'moyen-orient' },
  { code: 'BJ', label: 'Bénin', region: 'afrique-ouest' },
  { code: 'BF', label: 'Burkina Faso', region: 'afrique-ouest' },
  { code: 'CI', label: "Côte d'Ivoire", region: 'afrique-ouest' },
  { code: 'GN', label: 'Guinée', region: 'afrique-ouest' },
  { code: 'ML', label: 'Mali', region: 'afrique-ouest' },
  { code: 'NG', label: 'Nigeria', region: 'afrique-ouest' },
  { code: 'SN', label: 'Sénégal', region: 'afrique-ouest' },
  { code: 'TG', label: 'Togo', region: 'afrique-ouest' },
  { code: 'CM', label: 'Cameroun', region: 'afrique-centrale-est' },
  { code: 'CD', label: 'RD Congo', region: 'afrique-centrale-est' },
  { code: 'CG', label: 'Congo', region: 'afrique-centrale-est' },
  { code: 'ER', label: 'Érythrée', region: 'afrique-centrale-est' },
  { code: 'ET', label: 'Éthiopie', region: 'afrique-centrale-est' },
  { code: 'GA', label: 'Gabon', region: 'afrique-centrale-est' },
  { code: 'PL', label: 'Pologne', region: 'europe-est-balkans' },
  { code: 'RO', label: 'Roumanie', region: 'europe-est-balkans' },
  { code: 'RS', label: 'Serbie', region: 'europe-est-balkans' },
  { code: 'UA', label: 'Ukraine', region: 'europe-est-balkans' },
  { code: 'RU', label: 'Russie', region: 'europe-est-balkans' },
  { code: 'GR', label: 'Grèce', region: 'europe-est-balkans' },
  { code: 'BD', label: 'Bangladesh', region: 'asie-sud' },
  { code: 'IN', label: 'Inde', region: 'asie-sud' },
  { code: 'LK', label: 'Sri Lanka', region: 'asie-sud' },
  { code: 'PK', label: 'Pakistan', region: 'asie-sud' },
  { code: 'FR', label: 'France', region: 'europe-ouest' },
  { code: 'IT', label: 'Italie', region: 'europe-ouest' },
  { code: 'ES', label: 'Espagne', region: 'europe-ouest' },
  { code: 'BE', label: 'Belgique', region: 'europe-ouest' },
];

const COUNTRY_BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

export function regionOfCountry(code: string): RegionId | undefined {
  return COUNTRY_BY_CODE.get(code)?.region;
}
