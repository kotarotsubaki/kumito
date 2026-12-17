/*
 * Why: Configuration lookup and failures must be identical for every caller.
 * How: One read, UTF-8 decode, iterative JSONC parse, and validation load the config.
 * Contract: File and content problems return a result union instead of throwing.
 */

import type { Diagnostic, EffectiveConfig } from '../types.ts';

export const MISSING_CONFIG_ERROR_CODES: ReadonlySet<string> = new Set<string>();

export function loadConfig(
  configArg: string | undefined,
  cwd: string,
):
  | { kind: 'ok'; config: EffectiveConfig }
  | { kind: 'invalid'; diagnostics: Diagnostic[] }
  | { kind: 'fault'; diagnostic: Diagnostic } {
  throw new Error('Not implemented');
}
