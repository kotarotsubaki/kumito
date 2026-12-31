/*
 * Why: a class C violation may be suppressed only by a reason-bearing comment plus a
 * matching approval (SPEC-43 to SPEC-45); anything else must stay visible.
 *
 * How: judge all valid comments against the findings of every stage, so this runs last.
 * Targets and approvals are indexed once; hashes are computed when comments are scanned.
 *
 * Contract:
 * - A-1 (pre): `diagnostics` is the merged result of all stages; `disables` holds every
 *   valid comment of every scanned file (validity: core/disable-comment.ts); `config` is
 *   validated.
 * - A-2 (suppression): a diagnostic is hit only when `locations[0]` file and start line
 *   are a valid comment's file and target line and its rule is listed; later locations
 *   never count. Hit + approval equal on (file = srcDir/path, rule, reason, hash) ->
 *   removed; hit without approval -> the same diagnostic with severity
 *   `pending-approval` and `approval`. One approval covers every identical (comment,
 *   target line) pair of a file; approvals are per rule.
 * - A-3 (added, after A-2, each skipped only when its resolved level is null):
 *   site/disable-unused per (valid comment, listed rule) with no hit, also when that rule
 *   is off (stage source); site/disable-reason-length per valid comment whose trimmed
 *   reason has fewer code points than `min` (stage source); site/disable-limit for valid
 *   comments over `perFile` (per file, path order, 1:1) then over `perSite` (no
 *   location) (stage site); a comment counts once however many rules it lists. Anchor,
 *   actual and expected per the catalog.
 * - A-4 (invariant): an invalid comment suppresses, counts and matches nothing; no input
 *   is mutated; a diagnostic on no target line is returned unchanged.
 */

import { createHash } from 'node:crypto';
import type { Diagnostic, EffectiveConfig, Location } from '../types.ts';
import { compareCodePoints } from '../config/diagnostics.ts';
import type { ScannedComment } from './comments.ts';
import type { Registry } from './registry.ts';
import { evaluate } from './resolve.ts';

/** A comment that passed DC-1, tied to what matching and hashing need. */
export type ValidDisable = ScannedComment & {
  file: string; // project-root-relative, as in diagnostic locations and approvals
  targetLine: number;
  targetText: string;
  rules: string[];
  reason: string; // trimmed
  hash: string;
};

/**
 * Pre: `raw` is the comment from opening to closing delimiter.
 * Post: `sha256:` + lowercase hex SHA-256 of the UTF-8 of `raw + '\n' + targetLine`, with
 * its line terminator removed (CRLF and LF sources hash equally); indentation, trailing
 * spaces and any CR that is content count. `hasFinalLf` tells a caller using split('\n')
 * whether the source line had an LF; direct two-argument calls retain terminator trimming.
 */
export function approvalHash(raw: string, targetLine: string, hasFinalLf = true): string {
  const withoutLf = hasFinalLf ? targetLine.replace(/\n$/, '') : targetLine;
  const input = `${raw}\n${hasFinalLf ? withoutLf.replace(/\r$/, '') : withoutLf}`;
  return `sha256:${createHash('sha256').update(input, 'utf8').digest('hex')}`;
}

export function approvalKey(file: string, rule: string, reason: string, hash: string): string {
  return JSON.stringify([file, rule, reason, hash]);
}

function commentLocation(disable: ValidDisable): Location[] {
  return [{ file: disable.file, start: disable.startPosition, end: disable.endPosition }];
}

/** Pre: A-1. Post: A-2, A-3, A-4; returns a new array. */
export function applyDisables(
  diagnostics: Diagnostic[],
  disables: ValidDisable[],
  config: EffectiveConfig,
  registry: Registry,
): Diagnostic[] {
  const output: Diagnostic[] = [];
  const hits = new Set<string>();
  const targets = new Map<string, { disable: ValidDisable; index: number }>();
  for (let index = 0; index < disables.length; index += 1) {
    const disable = disables[index] as ValidDisable;
    targets.set(JSON.stringify([disable.file, disable.targetLine]), { disable, index });
  }
  const approvals = new Set(config.approvals.map((approval) => approvalKey(approval.file, approval.rule, approval.reason, approval.hash)));

  for (const diagnostic of diagnostics) {
    const primary = diagnostic.locations[0];
    const found = primary === undefined ? undefined : targets.get(JSON.stringify([primary.file, primary.start.line]));
    if (found === undefined || !found.disable.rules.includes(diagnostic.ruleId)) {
      output.push(diagnostic);
      continue;
    }
    const { disable, index } = found;
    hits.add(`${index}\0${diagnostic.ruleId}`);
    const key = approvalKey(disable.file, diagnostic.ruleId, disable.reason, disable.hash);
    if (approvals.has(key)) continue;
    output.push({
      ...diagnostic,
      severity: 'pending-approval',
      approval: { file: disable.file, rule: diagnostic.ruleId, reason: disable.reason, hash: disable.hash },
    });
  }

  const resolved = evaluate(registry, config).resolved;
  if (resolved.get('site/disable-unused')?.level !== null) {
    for (let index = 0; index < disables.length; index += 1) {
      const disable = disables[index] as ValidDisable;
      for (const rule of disable.rules) {
        if (hits.has(`${index}\0${rule}`)) continue;
        output.push({
          ruleId: 'site/disable-unused', severity: 'error', stage: 'source',
          message: `The directive names ${rule}, but no violation starts on its target line.`,
          locations: commentLocation(disable), actual: rule, expected: null, fix: null,
        });
      }
    }
  }

  const reasonRule = resolved.get('site/disable-reason-length');
  if (reasonRule !== undefined && reasonRule.level !== null) {
    const min = reasonRule.options.min as number;
    for (const disable of disables) {
      const length = [...disable.reason].length;
      if (length >= min) continue;
      output.push({
        ruleId: 'site/disable-reason-length', severity: 'error', stage: 'source',
        message: 'The directive reason is shorter than the configured minimum.',
        locations: commentLocation(disable), actual: String(length), expected: `>= ${min}`, fix: null,
      });
    }
  }

  const limitRule = resolved.get('site/disable-limit');
  if (limitRule !== undefined && limitRule.level !== null) {
    const perFile = limitRule.options.perFile as number;
    const perSite = limitRule.options.perSite as number;
    const counts = new Map<string, number>();
    for (const disable of disables) counts.set(disable.file, (counts.get(disable.file) ?? 0) + 1);
    for (const file of [...counts.keys()].sort(compareCodePoints)) {
      const count = counts.get(file) as number;
      if (count <= perFile) continue;
      const point = { line: 1, column: 1 };
      output.push({
        ruleId: 'site/disable-limit', severity: 'error', stage: 'site',
        message: 'The file contains more valid directives than the configured limit.',
        locations: [{ file, start: point, end: point }], actual: String(count), expected: `<= ${perFile}`, fix: null,
      });
    }
    if (disables.length > perSite) {
      output.push({
        ruleId: 'site/disable-limit', severity: 'error', stage: 'site',
        message: 'The site contains more valid directives than the configured limit.',
        locations: [], actual: String(disables.length), expected: `<= ${perSite}`, fix: null,
      });
    }
  }
  return output;
}
