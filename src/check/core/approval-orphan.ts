/*
 * Why: a stale approval must be visible after a comment, reason or target line changes.
 *
 * How: index every valid disable's approval keys once, then compare the configured
 * approvals in array order.
 *
 * Contract:
 * - AO-1 (post): one diagnostic per approval matching no valid comment on (file, rule,
 *   trimmed reason, hash), in array order, stage site, `locations: []`, the entry in
 *   `message`.
 * - AO-2: a matching approval is not an orphan when its target line has no violation or
 *   its rule is off (site/disable-unused reports the comment). Invalid comments and
 *   unscanned files match nothing.
 */

import type { Diagnostic, EffectiveConfig } from '../../types.ts';
import { approvalKey, type ValidDisable } from '../disable.ts';

/** Return one site-stage diagnostic for every approval that matches no valid comment. */
export function orphanDiagnostics(config: EffectiveConfig, disables: ValidDisable[]): Diagnostic[] {
  const matching = new Set<string>();
  for (const disable of disables) {
    for (const rule of disable.rules) matching.add(approvalKey(disable.file, rule, disable.reason, disable.hash));
  }
  const output: Diagnostic[] = [];
  for (const approval of config.approvals) {
    if (matching.has(approvalKey(approval.file, approval.rule, approval.reason, approval.hash))) continue;
    output.push({
      ruleId: 'core/approval-orphan', severity: 'error', stage: 'site',
      message: `The approval matches no valid directive: ${JSON.stringify(approval)}`,
      locations: [], actual: null, expected: null, fix: null,
    });
  }
  return output;
}
