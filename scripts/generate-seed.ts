/**
 * Génère supabase/seed.sql à partir des référentiels de packages/shared.
 * Usage : pnpm seed:generate
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { COUNTRIES, REGIONS, flattenReligions } from '../packages/shared/src/index';

const q = (v: string | null | undefined) => (v == null ? 'null' : `'${v.replace(/'/g, "''")}'`);

const lines: string[] = [
  '-- Fichier généré par scripts/generate-seed.ts : ne pas modifier à la main.',
  '',
  'insert into public.regions (id, label, required_language) values',
  REGIONS.map((r) => `  (${q(r.id)}, ${q(r.label)}, ${q(r.requiredLanguage)})`).join(',\n') + ';',
  '',
  'insert into public.countries (code, label, region_id) values',
  COUNTRIES.map((c) => `  (${q(c.code)}, ${q(c.label)}, ${q(c.region)})`).join(',\n') + ';',
  '',
  '-- Ordre parent avant enfant, garanti par le parcours en profondeur.',
  'insert into public.religions (id, parent_id, root_id, level, label) values',
  flattenReligions()
    .map((r) => `  (${q(r.id)}, ${q(r.parentId)}, ${q(r.rootId)}, ${r.level}, ${q(r.label)})`)
    .join(',\n') + ';',
  '',
];

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../supabase/seed.sql');
writeFileSync(out, lines.join('\n'));
console.log(`Seed écrit dans ${out}`);
