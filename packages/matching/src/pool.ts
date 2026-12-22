/**
 * Passage entre la base et l'algorithme : lignes de `matching_pool` → candidats,
 * résultat de `matchSlot` → charge utile de `save_matching`.
 *
 * Utilisé par la fonction Edge `matching` (supabase/functions/matching).
 * Rien ici ne doit être journalisé : les lignes contiennent la religion et la file.
 */
import { LANGUAGES, type Gender, type LanguageCode, type Queue } from '@akinza/shared';

import { DEFAULT_WEIGHTS, matchSlot, type Candidate, type MatchingResult, type MatchingWeights } from './index';

/** Une ligne renvoyée par la fonction SQL `matching_pool`. */
export type PoolRow = {
  id: string;
  gender: Gender;
  queue: Queue;
  religion_id: string;
  wanted_religion_root: string;
  country_code: string;
  languages: string[] | null;
  age: number;
  blocked: string[] | null;
  met_before: string[] | null;
  /** Membres que ce membre a dit vouloir revoir (écran après la sortie). */
  wants_to_see_again?: string[] | null;
};

const KNOWN_LANGUAGES = new Set<string>(Object.keys(LANGUAGES));

export function toCandidate(row: PoolRow): Candidate {
  return {
    id: row.id,
    gender: row.gender,
    queue: row.queue,
    religionId: row.religion_id,
    wantedReligionRoot: row.wanted_religion_root,
    countryCode: row.country_code,
    languages: (row.languages ?? []).filter((l): l is LanguageCode => KNOWN_LANGUAGES.has(l)),
    age: row.age,
    blocked: row.blocked ?? [],
    metBefore: row.met_before ?? [],
    wantsToSeeAgain: row.wants_to_see_again ?? [],
  };
}

/** Forme les tables d'une sortie à partir des lignes de la base. */
export function matchEvent(rows: PoolRow[], weights: MatchingWeights = DEFAULT_WEIGHTS): MatchingResult {
  return matchSlot(rows.map(toCandidate), weights);
}

/** Résumé sans donnée personnelle, seul élément que la fonction Edge peut journaliser. */
export function summarize(result: MatchingResult): { tables: number; placed: number; unplaced: number } {
  return {
    tables: result.tables.length,
    placed: result.tables.reduce((n, t) => n + t.memberIds.length, 0),
    unplaced: result.unplaced.length,
  };
}
