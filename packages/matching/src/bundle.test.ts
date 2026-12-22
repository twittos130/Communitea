import { readFileSync } from 'node:fs';

import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';

// @ts-expect-error script JavaScript sans déclaration de types
import { OUTFILE, bundleOptions } from '../../../scripts/bundle-matching.mjs';

describe('copie pour la fonction Edge', () => {
  it('est à jour (sinon : pnpm matching:bundle)', async () => {
    const out = await build({ ...bundleOptions, write: false, outfile: OUTFILE });
    expect(readFileSync(OUTFILE, 'utf8')).toBe(out.outputFiles![0]!.text);
  });
});
