/*
 * Why: The CLI and later session/dev units need a dependency-safe handoff.
 * How: A computed dynamic import supports both source and compiled layouts.
 * Contract: Session entries return SessionResult; dev entries return pass/fail/error.
 */

import type { Diagnostic } from '../types.ts';

export type SessionResult = { diagnostics: Diagnostic[]; error: boolean };

export async function importEntry(kind: 'session' | 'dev'): Promise<unknown> {
  throw new Error('Not implemented');
}
