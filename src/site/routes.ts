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

import { compareCodePoints, escapeArg } from '../config/diagnostics.ts';
import type { Diagnostic, EffectiveConfig, Location, SourceFile } from '../types.ts';
import { EXPECTED, fileLoc, violation } from './model.ts';

type Producer =
  | { type: 'file'; path: string }
  | { type: 'redirect'; key: string }
  | { type: 'reserved' };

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
  const outputs = new Map<string, Producer[]>();
  const add = (path: string, producer: Producer): void => {
    const producers = outputs.get(path);
    if (producers === undefined) outputs.set(path, [producer]);
    else producers.push(producer);
  };
  for (const file of files) {
    if (!junkMatched.has(file.path) && file.outPath !== null &&
      (file.kind === 'page' || file.kind === 'error-page' || file.kind === 'asset')) {
      add(file.outPath, { type: 'file', path: file.path });
    }
  }
  const pageUrls = new Set(files.filter((file) => file.kind === 'page').map((file) => file.url));
  for (const key of Object.keys(config.redirects)) {
    if (!pageUrls.has(key)) add(`${key.slice(1)}index.html`, { type: 'redirect', key });
  }
  add('sitemap.xml', { type: 'reserved' });

  const locations = (producers: readonly Producer[]): Location[] => {
    const result: Location[] = [];
    const sourceFiles = producers.filter((producer) => producer.type === 'file')
      .sort((a, b) => compareCodePoints(a.path, b.path));
    for (const producer of sourceFiles) result.push(fileLoc(config, producer.path));
    const redirects = producers.filter((producer) => producer.type === 'redirect')
      .sort((a, b) => compareCodePoints(a.key, b.key));
    for (const _producer of redirects) {
      result.push({ file: configFileName, start: { line: 1, column: 1 }, end: { line: 1, column: 1 } });
    }
    return result;
  };
  const conflict = (actual: string, where: Location[], reason: string): Diagnostic => violation(
    'files/route-conflict', 'site', where, actual, EXPECTED['files/route-conflict'],
    `${reason}: ${escapeArg(actual, 128)}`, null,
  );
  const diagnostics: Diagnostic[] = [];
  const outputPaths = [...outputs.keys()].sort(compareCodePoints);
  for (const path of outputPaths) {
    const producers = outputs.get(path) as Producer[];
    if (producers.length > 1) diagnostics.push(conflict(path, locations(producers), 'Multiple sources produce one output path'));
  }
  const contained = new Map<string, Producer[]>();
  for (const path of outputPaths) {
    const producers = outputs.get(path) as Producer[];
    let slash = path.lastIndexOf('/');
    while (slash !== -1) {
      const prefix = path.slice(0, slash);
      if (outputs.has(prefix)) {
        const list = contained.get(prefix);
        if (list === undefined) contained.set(prefix, [...producers]);
        else list.push(...producers);
      }
      slash = path.lastIndexOf('/', slash - 1);
    }
  }
  for (const path of [...contained.keys()].sort(compareCodePoints)) {
    const descendants = contained.get(path) as Producer[];
    const own = outputs.get(path) as Producer[];
    diagnostics.push(conflict(path, [...locations(own), ...locations(descendants)], 'An output path contains another output'));
  }
  for (const path of outputPaths) {
    if (path === '_kumito' || path.startsWith('_kumito/')) {
      diagnostics.push(conflict(path, locations(outputs.get(path) as Producer[]), 'Output is inside the reserved _kumito area'));
    }
  }
  return diagnostics;
}
