/*
 * Why: No two producers may claim one output path, contain another output as a
 * directory, or write into the reserved `_kumito` area (SPEC-20, REQ-015).
 *
 * How: Pure output-path indexing detects same-path, containment and reserved-area
 * conflicts after route-group removal.
 *
 * Contract: configFileName is used only for redirect locations and is never read.
 * Source-file locations precede redirect locations in code point order. Junk-matched
 * files are excluded and `llms.txt` is not reserved by U2.
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../types.ts';

export function routeDiagnostics(
  config: EffectiveConfig,
  configFileName: string,
  files: readonly SourceFile[],
  junkMatched: ReadonlySet<string>,
): Diagnostic[] {
  throw new Error('Not implemented');
}
