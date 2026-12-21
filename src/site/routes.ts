/*
 * Why: No two producers may claim one output path, contain another output as a
 * directory, or write into the reserved `_kumito` area (SPEC-20, REQ-015).
 *
 * How: A Map from output path to its producers, then three independent passes. Paths
 * are compared exactly (case-sensitive).
 *
 * Contract:
 * - R-1 (producers): every page, error page and asset not junk-matched, at its
 *   `outPath`; each `config.redirects` key not equal to the `url` of any `page`, at
 *   `key.slice(1) + 'index.html'` (the redirect value is never read here; that is U3's
 *   site/redirect-valid); the reserved `sitemap.xml`. `llms.txt` is not reserved (#13).
 * - R-2 (same path): each output path with two or more producers -> one diagnostic,
 *   `actual` the path.
 * - R-3 (containment): each output path P that is a proper `/`-prefix of another output
 *   path -> one diagnostic, `actual` P; locations are P's producers, then those of every
 *   path below P.
 * - R-4 (reserved area): each output path equal to `_kumito` or starting with `_kumito/`
 *   -> one diagnostic at its producers, `actual` that path.
 * - R-5 (location order, REQ-015, REQ-016): within each producer list, file producers in
 *   compareCodePoints order of source path at `fileLoc`, then redirect producers in
 *   compareCodePoints order of key at `{ file: configFileName, start: 1:1, end: 1:1 }`;
 *   reserved producers have no location. configFileName is never opened or stat-ed.
 * - R-6: every diagnostic has stage `site` and `expected` EXPECTED['files/route-conflict'].
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../types.ts';

/**
 * Pre: `files` is the complete classified list of one fault-free walk; `junkMatched` is
 * classify's set; `configFileName` is project-root-relative and `/`-separated.
 * Post: R-1 to R-6; diagnostics in the order R-2, R-3, R-4, each pass in code point order
 * of `actual`. Pure; inputs not mutated.
 */
export function routeDiagnostics(
  config: EffectiveConfig,
  configFileName: string,
  files: readonly SourceFile[],
  junkMatched: ReadonlySet<string>,
): Diagnostic[] {
  throw new Error('Not implemented');
}
