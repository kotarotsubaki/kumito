/*
 * Why: U3, U4 and U5 need one deterministic SiteModel and all U2 diagnostics before
 * composition or output begins (SPEC-13 to SPEC-20, REQ-001, REQ-018).
 *
 * How: The entry will orchestrate walking, name checks, classification, ownership,
 * layouts and routes behind one runtime-fault boundary.
 *
 * Contract: resolveSite never opens configFileName, writes no output and installs no
 * handlers. Files are sorted in code point order. Runtime faults return an empty site
 * without rule diagnostics; the entry does not reject for expected I/O failures or
 * unexpected exceptions.
 */

import type { Diagnostic, EffectiveConfig, SiteModel } from '../types.ts';

export type SiteResult = {
  site: SiteModel;
  diagnostics: Diagnostic[];
};

export async function resolveSite(
  config: EffectiveConfig,
  configFileName: string,
): Promise<SiteResult> {
  throw new Error('Not implemented');
}
