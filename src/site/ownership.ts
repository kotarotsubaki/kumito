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

import { escapeArg } from '../config/diagnostics.ts';
import type { Diagnostic, EffectiveConfig, SourceFile } from '../types.ts';
import { isJunkMatched } from './classify.ts';
import { EXPECTED, fileLoc, violation } from './model.ts';

const SCRIPT_EXTENSION = /\.(mjs|cjs|ts|jsx|tsx|mts|cts)$/;
const HTML_OWNERS = new Set(['page', 'error-page', 'layout', 'part']);

function withExtension(path: string, extension: string): string {
  return `${path.slice(0, path.lastIndexOf('.'))}${extension}`;
}

/**
 * Pre: `files` is the complete classified list of one fault-free walk, paths unique.
 * Post: O-1 diagnostics, then O-2, then O-3. Pure; throws (-> kumito/internal at the
 * entry) only when the config violates its loaded shape, such as `pageJs: null`.
 */
export function ownershipDiagnostics(
  config: EffectiveConfig,
  files: readonly SourceFile[],
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const byPath = new Map(files.map((file) => [file.path, file]));
  const globalCss = new Set(config.globalCss);
  const globalJs = new Set(config.globalJs);
  const pageJs = new Set(config.pageJs);

  for (const file of files) {
    if (file.kind === 'css' && !isJunkMatched(config, file.path)) {
      const counterpart = byPath.get(withExtension(file.path, '.html'));
      if (!globalCss.has(file.path) && (counterpart === undefined || !HTML_OWNERS.has(counterpart.kind))) {
        diagnostics.push(violation(
          'files/orphan-css', 'site', [fileLoc(config, file.path)], file.path, EXPECTED['files/orphan-css'],
          `Orphan CSS: ${escapeArg(file.path, 128)}`, null,
        ));
      }
    }
    const base = file.path.split('/').pop() as string;
    const forbiddenExtension = SCRIPT_EXTENSION.test(base);
    if (forbiddenExtension || file.kind === 'js') {
      const counterpart = file.kind === 'js' ? byPath.get(withExtension(file.path, '.html')) : undefined;
      const allowed = file.kind === 'js' && (globalJs.has(file.path) ||
        (counterpart?.kind === 'page' && pageJs.has(counterpart.path)));
      if (forbiddenExtension || !allowed) {
        diagnostics.push(violation(
          'js/entry-policy', 'site', [fileLoc(config, file.path)], null, null,
          `Disallowed JavaScript entry: ${escapeArg(file.path, 128)}`, null,
        ));
      }
    }
  }

  const seen = new Set<string>();
  for (const entry of config.pageJs) {
    let invalid = seen.has(entry);
    if (!invalid) {
      seen.add(entry);
      const page = byPath.get(entry);
      invalid = page === undefined || page.kind !== 'page' || !byPath.has(withExtension(entry, '.js'));
    }
    if (invalid) {
      diagnostics.push(violation(
        'js/page-allow-valid', 'site', [], entry, null,
        `Invalid pageJs entry: ${escapeArg(entry, 128)}`, null,
      ));
    }
  }
  return diagnostics;
}
