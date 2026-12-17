/*
 * Why: Only valid configuration may reach checking or building.
 * How: Hand-written validation applies SPEC-4 forms, defaults, and filesystem conditions.
 * Contract: Content defects return config diagnostics; unexpected filesystem errors propagate.
 */

import type { Diagnostic, EffectiveConfig } from '../types.ts';

export function isConfigPath(s: string): boolean {
  throw new Error('Not implemented');
}

export function isIgnoredPath(s: string): boolean {
  throw new Error('Not implemented');
}

export function existsLiterally(base: string, rel: string, kind: 'file' | 'directory'): boolean {
  throw new Error('Not implemented');
}

export function isInside(a: string, b: string, sep?: string): boolean {
  throw new Error('Not implemented');
}

export function validateConfig(
  value: Record<string, unknown>,
  projectRoot: string,
): { ok: true; config: EffectiveConfig } | { ok: false; diagnostics: Diagnostic[] } {
  throw new Error('Not implemented');
}
