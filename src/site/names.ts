/*
 * Why: Source names become URLs and output paths, so invalid or non-portable names must
 * be diagnosed before routes are computed (SPEC-14, REQ-003 to REQ-005).
 *
 * How: Pure per-entry checks implement the name grammar, Windows-reserved names and the
 * reserved-directory rule.
 *
 * Contract: Diagnostics are anchored at the entry's own path with stage `source`.
 * Junk-matched regular files are exempt; a base starting with `_` never gets
 * files/name-chars (owner decision).
 */

import type { Diagnostic, EffectiveConfig } from '../types.ts';
import type { Entry } from './model.ts';

export function nameDiagnostics(
  config: EffectiveConfig,
  entry: Entry,
  junkMatched: boolean,
): Diagnostic[] {
  throw new Error('Not implemented');
}
