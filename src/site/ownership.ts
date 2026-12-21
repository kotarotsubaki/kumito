/*
 * Why: CSS and JavaScript entries need an owning document or an explicit configuration
 * allowance (SPEC-17, REQ-009 to REQ-011).
 *
 * How: Pure lookups over classified files implement orphan-CSS, JavaScript entry and
 * pageJs validation diagnostics.
 *
 * Contract: Rule stages and anchors follow the catalog. pageJs is examined in array
 * order, produces at most one diagnostic per entry, and remains a rule violation rather
 * than a configuration fault.
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../types.ts';

export function ownershipDiagnostics(
  config: EffectiveConfig,
  files: readonly SourceFile[],
): Diagnostic[] {
  throw new Error('Not implemented');
}
