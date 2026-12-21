/*
 * Why: CSS and JavaScript entries need an owning document or an explicit configuration
 * allowance (SPEC-17, REQ-009 to REQ-011).
 *
 * How: Pure lookups through a Map from srcDir-relative path to SourceFile. "Same folder,
 * same name part" is `dir + '/' + name + '.html'`, or `name + '.html'` at the root.
 *
 * Contract:
 * - O-1 (files/orphan-css): a `css` file (any folder, `_parts` included) is valid when its
 *   same-name `.html` exists with kind page, error-page, layout or part, or its path is
 *   an exact entry of `globalCss`. Otherwise one diagnostic, stage `site`, at the file,
 *   `actual` its path. `docs.css` does not pair with `docs/index.html`.
 * - O-2 (js/entry-policy): one diagnostic, stage `site`, at the file, `actual` and
 *   `expected` null, for a regular file whose base ends exactly (case-sensitive) in
 *   `.mjs`, `.cjs`, `.ts`, `.jsx`, `.tsx`, `.mts` or `.cts` (OQ-3); and for a `js` file
 *   `X.js` unless its path is in `globalJs`, or the same-folder `X.html` is a `page`
 *   whose path is in `pageJs`. `app.JS` is an asset and is not judged.
 * - O-3 (js/page-allow-valid): `pageJs` in array order; per entry the first that holds
 *   decides: seen earlier; no file has that path; that file is not a `page`; no regular
 *   file at the same-folder `X.js`. At most one diagnostic per entry, `locations: []`,
 *   stage `site`, `actual` the entry as written, `expected` null. The first occurrence
 *   of a duplicate is judged by the last three conditions only. It is a rule violation
 *   (outcome `fail`), never `config/invalid`.
 * - O-4: no junk input is needed (classify C-4); inputs are not mutated.
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../types.ts';

/**
 * Pre: `files` is the complete classified list of one fault-free walk, paths unique.
 * Post: O-1 diagnostics, then O-2, then O-3. Pure; throws (-> kumito/internal at the
 * entry) only when the config violates its loaded shape, such as `pageJs: null`.
 */
export function ownershipDiagnostics(
  config: EffectiveConfig,
  files: readonly SourceFile[],
): Diagnostic[] {
  throw new Error('Not implemented');
}
