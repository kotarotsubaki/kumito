/*
 * Why: Every page needs its applicable outer-to-inner layout chain, and document tags in
 * inner layouts must be diagnosed (SPEC-18, SPEC-19, REQ-012 to REQ-014).
 *
 * How: parse5 start-tag tokens will drive layout classification and source locations;
 * pure path indexing will produce layout chains.
 *
 * Contract: Only the innermost applicable outer layout is used. Error pages use only the
 * root outer layout. layoutsFor returns a fresh array for pages and error pages and an
 * empty array for other paths.
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../types.ts';

export type LayoutResult = {
  layoutsFor(page: string): string[];
  diagnostics: Diagnostic[];
};

export function resolveLayouts(
  config: EffectiveConfig,
  files: readonly SourceFile[],
): LayoutResult {
  throw new Error('Not implemented');
}
