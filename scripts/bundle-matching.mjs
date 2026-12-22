// Copie l'algorithme de packages/matching (et les référentiels de packages/shared)
// en un seul fichier JavaScript lisible par la fonction Edge `matching` (Deno).
// À relancer après toute modification de l'algorithme : pnpm matching:bundle
// (un test de packages/matching échoue si le fichier n'est plus à jour).
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const OUTFILE = resolve(root, 'supabase/functions/_shared/matching.js');

export const bundleOptions = {
  absWorkingDir: root,
  entryPoints: ['packages/matching/src/pool.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  mainFields: ['main', 'module'],
  target: 'es2022',
  legalComments: 'none',
  banner: {
    js: '// Fichier généré par scripts/bundle-matching.mjs depuis packages/matching : ne pas modifier à la main.',
  },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build({ ...bundleOptions, outfile: OUTFILE });
}
