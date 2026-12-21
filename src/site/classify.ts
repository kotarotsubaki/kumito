/*
 * Why: Later units need one stable kind, URL, output path and content for each source
 * file (SPEC-15, SPEC-16, REQ-006 to REQ-008, REQ-017).
 *
 * How: Pure classification maps walked files to frozen SourceFile values and records
 * placement diagnostics and junk-matched paths.
 *
 * Contract: Paths use `/` separators, route groups are removed outside root `_parts`,
 * bytes are preserved, and text follows the strict UTF-8 contract. Inputs are not
 * mutated.
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../types.ts';

export type ClassificationResult = {
  files: SourceFile[];
  diagnostics: Diagnostic[];
  junkMatched: Set<string>;
};

export function isJunkMatched(config: EffectiveConfig, path: string): boolean {
  throw new Error('Not implemented');
}

export function classifyFiles(
  config: EffectiveConfig,
  inputs: readonly { path: string; bytes: Uint8Array }[],
): ClassificationResult {
  throw new Error('Not implemented');
}
