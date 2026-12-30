/*
 * Why: a class C violation may be suppressed only by a reason-bearing comment plus a
 * matching approval (SPEC-43 to SPEC-45); anything else must stay visible.
 *
 * How: judge all valid comments against the findings of every stage, so this runs last.
 * Two valid comments cannot share a target line (the first would be stacked, DC-1), so a
 * comment is looked up by (file, target line), approvals by their four values, and each
 * hash is computed once: work is linear in findings, comments and approvals (REQ-031).
 *
 * Contract:
 * - A-1 (pre): `diagnostics` is the merged result of all stages; `disables` holds every
 *   valid comment of every scanned file (validity: core/disable-comment.ts); `config` is
 *   validated.
 * - A-2 (suppression): a diagnostic is hit only when `locations[0]` file and start line
 *   are a valid comment's file and target line and its rule is listed; later locations
 *   never count. Hit + approval equal on (file = srcDir/path, rule, reason, hash) ->
 *   removed; hit without approval -> the same diagnostic with severity
 *   `pending-approval` and `approval` = { file: project-root-relative, rule: the
 *   diagnostic's rule, reason: the comment's trimmed reason, hash: approvalHash }. Pasting
 *   that object unchanged into the config's `approvals` approves the violation (SPEC-44).
 *   One approval covers every identical (comment, target line) pair of a file; approvals
 *   are per rule.
 * - A-3 (added, after A-2, each skipped only when its resolved level is null):
 *   site/disable-unused per (valid comment, listed rule) with no hit, also when that rule
 *   is off (stage source); site/disable-reason-length per valid comment whose trimmed
 *   reason has fewer code points than `min` (stage source); site/disable-limit for valid
 *   comments over `perFile` (per file, path order, 1:1) then over `perSite` (no
 *   location) (stage site); a comment counts once however many rules it lists. Anchor,
 *   actual and expected per the catalog.
 * - A-4 (invariant): an invalid comment suppresses, counts and matches nothing; no input
 *   is mutated; a diagnostic on no target line is returned unchanged.
 * - A-5 (size): any number of diagnostics or comments is handled without passing a list as
 *   call arguments (engine.ts R-10).
 */

import type { Approval, Diagnostic, EffectiveConfig } from '../types.ts';
import type { ScannedComment } from './comments.ts';
import type { Registry } from './registry.ts';

/**
 * A comment that passed DC-1, tied to what matching and hashing need. `file` is
 * project-root-relative, as in diagnostic locations and approvals; `targetLine` is 1-based;
 * `targetText` is that line as written; `rules` are distinct class C IDs in written order;
 * `reason` is trimmed and not empty.
 */
export type ValidDisable = ScannedComment & {
  file: string;
  targetLine: number;
  targetText: string;
  rules: string[];
  reason: string;
};

/**
 * Pre: `raw` is the comment from opening to closing delimiter.
 * Post: `sha256:` + lowercase hex SHA-256 of the UTF-8 of `raw + '\n' + targetLine`, with
 * trailing CR/LF of `targetLine` removed (CRLF and LF sources hash equally); indentation
 * and trailing spaces count. Pure.
 */
export declare function approvalHash(raw: string, targetLine: string): string;
/**
 * Post: true iff `rule` is listed by `disable` and `approval` equals (disable.file, rule,
 * disable.reason, hash of its comment and target line), compared literally (SPEC-45). This
 * defines a match; a keyed lookup over many pairs must give the same answer.
 */
export declare function approvalMatches(approval: Approval, disable: ValidDisable, rule: string): boolean;
/** Pre: A-1. Post: A-2 to A-5; returns a new array. */
export declare function applyDisables(
  diagnostics: Diagnostic[],
  disables: ValidDisable[],
  config: EffectiveConfig,
  registry: Registry,
): Diagnostic[];
