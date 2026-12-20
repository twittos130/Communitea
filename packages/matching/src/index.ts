/**
 * Matching v1 : « filtrer, regrouper, compléter ».
 *
 * Lancé la veille de chaque sortie sur l'ensemble des réservations d'un créneau
 * (même ville, même date, même activité). Le résultat est ensuite validé
 * par un admin avant d'être envoyé aux membres.
 *
 * Règles strictes (jamais relâchées) :
 *  - même file (générale ou LGBT+) ;
 *  - même religion souhaitée (niveau 1 de l'arbre, ex. « christianisme ») ;
 *  - aucune personne bloquée ou signalée par un autre membre de la table ;
 *  - au moins une langue parlée par tous.
 * Règles indicatives (score) : région d'origine, sous-confession, âge, rencontres passées.
 */
import {
  NEIGHBOUR_REGIONS,
  TABLE_MIN_SIZE,
  TABLE_SIZE,
  getReligion,
  regionOfCountry,
  type Gender,
  type LanguageCode,
  type Queue,
} from '@akinza/shared';

export type Candidate = {
  id: string;
  gender: Gender;
  queue: Queue;
  /** Religion exacte du membre (feuille ou nœud de l'arbre). */
  religionId: string;
  /** Racine de religion souhaitée pour la table, ex. « christianisme ». Critère strict. */
  wantedReligionRoot: string;
  /** Pays d'origine (ISO alpha-2). */
  countryCode: string;
  languages: LanguageCode[];
  age: number;
  /** Membres déjà rencontrés lors d'une sortie précédente. */
  metBefore?: string[];
  /** Membres que ce membre a dit vouloir revoir. */
  wantsToSeeAgain?: string[];
  /** Membres bloqués ou signalés par ce membre. */
  blocked?: string[];
};

export type MatchingWeights = {
  sameRegion: number;
  neighbourRegion: number;
  sameReligion: number;
  sameReligionBranch: number;
  closeAge: number;
  closeAgeYears: number;
  metBefore: number;
  mutualWantsToSeeAgain: number;
};

/** Pondérations par défaut ; à terme lues depuis une table de configuration. */
export const DEFAULT_WEIGHTS: MatchingWeights = {
  sameRegion: 3,
  neighbourRegion: 1,
  sameReligion: 2,
  sameReligionBranch: 1,
  closeAge: 1,
  closeAgeYears: 8,
  metBefore: -5,
  mutualWantsToSeeAgain: 2,
};

export type Table = {
  memberIds: string[];
  score: number;
  /** Écarts aux règles idéales, à montrer à l'admin (ex. équilibre 4/2). */
  warnings: string[];
};

export type UnplacedReason = 'pool-too-small' | 'no-compatible-table';

export type MatchingResult = {
  tables: Table[];
  unplaced: { id: string; reason: UnplacedReason }[];
};

const IDEAL_PER_GENDER = TABLE_SIZE / 2;
const RELAXED_PER_GENDER = IDEAL_PER_GENDER + 1;

function isBlocked(a: Candidate, b: Candidate): boolean {
  return Boolean(a.blocked?.includes(b.id) || b.blocked?.includes(a.id));
}

function religionBranch(religionId: string): string | undefined {
  // Niveau 2 de l'arbre (ex. « orthodoxe »), ou le nœud lui-même s'il est racine.
  let node = getReligion(religionId);
  while (node && node.level > 2 && node.parentId) node = getReligion(node.parentId);
  return node?.id;
}

export function pairScore(a: Candidate, b: Candidate, w: MatchingWeights = DEFAULT_WEIGHTS): number {
  let score = 0;

  const ra = regionOfCountry(a.countryCode);
  const rb = regionOfCountry(b.countryCode);
  if (ra && rb) {
    if (ra === rb) score += w.sameRegion;
    else if (NEIGHBOUR_REGIONS[ra].includes(rb)) score += w.neighbourRegion;
  }

  if (a.religionId === b.religionId) score += w.sameReligion;
  else if (religionBranch(a.religionId) === religionBranch(b.religionId)) score += w.sameReligionBranch;

  if (Math.abs(a.age - b.age) <= w.closeAgeYears) score += w.closeAge;

  const met = a.metBefore?.includes(b.id) || b.metBefore?.includes(a.id);
  if (met) {
    const mutual = a.wantsToSeeAgain?.includes(b.id) && b.wantsToSeeAgain?.includes(a.id);
    score += mutual ? w.mutualWantsToSeeAgain : w.metBefore;
  }

  return score;
}

function commonLanguages(members: Candidate[]): Set<LanguageCode> {
  const [first, ...rest] = members;
  const common = new Set(first?.languages ?? []);
  for (const m of rest) for (const l of [...common]) if (!m.languages.includes(l)) common.delete(l);
  return common;
}

function canJoin(table: Candidate[], c: Candidate, maxPerGender: number | null): boolean {
  if (table.some((m) => isBlocked(m, c))) return false;
  if (commonLanguages([...table, c]).size === 0) return false;
  if (maxPerGender !== null && table.filter((m) => m.gender === c.gender).length >= maxPerGender) return false;
  return true;
}

function tableScore(members: Candidate[], w: MatchingWeights): number {
  let s = 0;
  for (let i = 0; i < members.length; i++)
    for (let j = i + 1; j < members.length; j++) s += pairScore(members[i]!, members[j]!, w);
  return s;
}

/** Plus une personne a peu de « semblables » dans le bassin, plus elle est placée tôt. */
function difficulty(c: Candidate, pool: Candidate[]): number {
  const region = regionOfCountry(c.countryCode);
  return pool.filter((o) => o.id !== c.id && regionOfCountry(o.countryCode) === region).length;
}

function matchPool(pool: Candidate[], w: MatchingWeights, result: MatchingResult): void {
  const remaining = [...pool].sort((a, b) => difficulty(a, pool) - difficulty(b, pool));
  const genderLimited = pool[0]?.queue === 'general';

  while (remaining.length >= TABLE_MIN_SIZE) {
    const seed = remaining.shift()!;
    const table: Candidate[] = [seed];

    // On remplit d'abord avec l'équilibre idéal (3/3), puis on accepte 4/2 si besoin.
    for (const cap of genderLimited ? [IDEAL_PER_GENDER, RELAXED_PER_GENDER] : [null]) {
      while (table.length < TABLE_SIZE) {
        let best: Candidate | undefined;
        let bestGain = -Infinity;
        for (const c of remaining) {
          if (!canJoin(table, c, cap)) continue;
          const gain = table.reduce((s, m) => s + pairScore(m, c, w), 0);
          if (gain > bestGain) {
            bestGain = gain;
            best = c;
          }
        }
        if (!best) break;
        table.push(best);
        remaining.splice(remaining.indexOf(best), 1);
      }
    }

    if (table.length < TABLE_MIN_SIZE) {
      // Table impossible autour de cette personne : on rend les autres au bassin.
      for (const m of table.slice(1)) remaining.push(m);
      result.unplaced.push({ id: seed.id, reason: 'no-compatible-table' });
      continue;
    }

    const warnings: string[] = [];
    if (table.length < TABLE_SIZE) warnings.push(`table de ${table.length} personnes`);
    if (genderLimited) {
      const women = table.filter((m) => m.gender === 'femme').length;
      const men = table.length - women;
      if (women !== men) warnings.push(`équilibre ${women} femmes / ${men} hommes`);
    }
    result.tables.push({ memberIds: table.map((m) => m.id), score: tableScore(table, w), warnings });
  }

  for (const c of remaining) result.unplaced.push({ id: c.id, reason: 'pool-too-small' });
}

/**
 * Forme les tables pour un créneau.
 * Toutes les réservations passées en entrée doivent concerner le même créneau.
 */
export function matchSlot(candidates: Candidate[], weights: MatchingWeights = DEFAULT_WEIGHTS): MatchingResult {
  const result: MatchingResult = { tables: [], unplaced: [] };

  // 1. Filtrer : un bassin par file et par religion souhaitée (critères stricts).
  const pools = new Map<string, Candidate[]>();
  for (const c of candidates) {
    const key = `${c.queue}|${c.wantedReligionRoot}`;
    const pool = pools.get(key) ?? [];
    pool.push(c);
    pools.set(key, pool);
  }

  // 2 et 3. Regrouper et compléter dans chaque bassin.
  for (const pool of pools.values()) matchPool(pool, weights, result);

  return result;
}
