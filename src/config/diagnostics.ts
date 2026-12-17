/*
 * Why: All commands need deterministic diagnostics and consistent reports.
 * How: Pure helpers order, summarize, and render Diagnostic values without mutating them.
 * Contract: JSON and text output follow SPEC-7 through SPEC-10; faults use internal/fault.
 */

import type { Diagnostic } from '../types.ts';

export function compareCodePoints(a: string, b: string): number {
  throw new Error('Not implemented');
}

export function compareDiagnostics(a: Diagnostic, b: Diagnostic): number {
  throw new Error('Not implemented');
}

export function sortDiagnostics(list: Diagnostic[]): Diagnostic[] {
  throw new Error('Not implemented');
}

export function outcomeOf(diagnostics: Diagnostic[], error: boolean): 'pass' | 'fail' | 'error' {
  throw new Error('Not implemented');
}

export function renderJson(
  command: 'check' | 'build',
  version: string,
  outcome: 'pass' | 'fail' | 'error',
  sortedDiagnostics: Diagnostic[],
): string {
  throw new Error('Not implemented');
}

export function renderText(sortedDiagnostics: Diagnostic[]): string {
  throw new Error('Not implemented');
}

export function escapeArg(value: string, max: number): string {
  throw new Error('Not implemented');
}

export function configInvalid(
  message: string,
  actual?: string | null,
  expected?: string | null,
  fix?: string | null,
): Diagnostic {
  throw new Error('Not implemented');
}

export function fault(message: string): Diagnostic {
  throw new Error('Not implemented');
}
