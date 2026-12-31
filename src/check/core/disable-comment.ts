/*
 * Why: a malformed or forbidden disable directive must never suppress anything.
 *
 * How: validate each candidate (trimmed parser body starting with `kumito-disable`) as a
 * whole against the catalog's seven conditions. Line targets and the next candidate are
 * indexed once, so a large file does not lead to quadratic searches.
 *
 * Contract:
 * - DC-1 (valid iff all): `<!-- -->` in HTML or `/* *\/` in CSS/JS (never `//`); one line
 *   (LF/CRLF); only whitespace elsewhere on it; the catalog pattern; non-empty trimmed
 *   reason; every ID known, class C and not repeated; a target line (first later line
 *   with non-whitespace) exists and no candidate comment range overlaps it, including one
 *   that only starts there and ends later.
 * - DC-2 (post): exactly one diagnostic per invalid candidate, anchored at the comment
 *   start, stage source, however many conditions fail. Its message names the first failed
 *   condition in the catalog's order (delimiters, one line, own line, form, reason, rule
 *   IDs, target line), so different failures read differently and can be repaired. The
 *   wording is not a contract. `fix` never contains `off` or `disable`. Other comments
 *   give nothing.
 * - DC-3 (failure): an invalid candidate has no effect at all; class L and O violations
 *   it names remain.
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../../types.ts';
import type { ScannedComment } from '../comments.ts';
import { approvalHash, type ValidDisable } from '../disable.ts';
import type { Registry } from '../registry.ts';

const ID = '[a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*';
const FORM = new RegExp(`^kumito-disable-next-line[ \\t]+(${ID}(?:[ \\t]*,[ \\t]*${ID})*)[ \\t]+--(?:[ \\t]+(.*))?$`);
const HTML = new Set(['page', 'error-page', 'layout', 'part']);

export type DisableFileResult = { diagnostics: Diagnostic[]; disables: ValidDisable[] };

/** Scan one readable source and judge every candidate without changing the input. */
export function scanDisableFile(
  file: SourceFile,
  config: EffectiveConfig,
  registry: Registry,
  comments: ScannedComment[],
): DisableFileResult {
  const text = file.text;
  const result: DisableFileResult = { diagnostics: [], disables: [] };
  if (text === null) return result;

  const lines = text.split('\n');
  const nextTargets: (number | null)[] = Array(lines.length);
  let nextTarget: number | null = null;
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    nextTargets[index] = nextTarget;
    if (lines[index]?.trim() !== '') nextTarget = index;
  }

  const bodies = comments.map((comment) => comment.body.trim());
  const nextCandidates: (number | null)[] = Array(comments.length);
  let nextCandidate: number | null = null;
  for (let index = comments.length - 1; index >= 0; index -= 1) {
    nextCandidates[index] = nextCandidate;
    if (bodies[index]?.startsWith('kumito-disable')) nextCandidate = comments[index]?.startPosition.line ?? null;
  }

  for (let index = 0; index < comments.length; index += 1) {
    const comment = comments[index] as ScannedComment;
    const trimmed = bodies[index] as string;
    if (!trimmed.startsWith('kumito-disable')) continue;
    const match = FORM.exec(trimmed);
    const rules = match?.[1]?.split(',').map((id) => id.trim()) ?? [];
    const reason = match?.[2]?.trim() ?? '';
    const sourceLine = comment.startPosition.line - 1;
    const targetIndex = nextTargets[sourceLine] ?? null;
    const targetText = targetIndex === null ? null : lines[targetIndex] as string;
    const delimiters = HTML.has(file.kind)
      ? comment.raw.startsWith('<!--') && comment.raw.endsWith('-->')
      : comment.raw.startsWith('/*') && comment.raw.endsWith('*/');
    const known = rules.length > 0 && new Set(rules).size === rules.length && rules.every((id) => registry.get(id)?.def.stop === 'C');
    const stacked = targetIndex !== null && nextCandidates[index] === targetIndex + 1;
    const problem = !delimiters ? 'The directive delimiters are invalid.' :
      comment.raw.includes('\n') ? 'The directive must fit on one line.' :
        lines[sourceLine]?.trim() !== comment.raw ? 'The directive must be on a line by itself.' :
          match === null ? 'The directive does not match the required form.' :
            reason === '' ? 'The directive reason is empty.' :
              !known ? 'The directive rule IDs are invalid.' :
                targetText === null || stacked ? 'The directive has no usable target line.' : null;
    if (problem !== null) {
      result.diagnostics.push({
        ruleId: 'core/disable-comment', severity: 'error', stage: 'source',
        message: problem,
        locations: [{ file: `${config.srcDir}/${file.path}`, start: comment.startPosition, end: comment.endPosition }],
        actual: null, expected: null, fix: null,
      });
      continue;
    }
    result.disables.push({
      ...comment,
      file: `${config.srcDir}/${file.path}`,
      targetLine: (targetIndex as number) + 1,
      targetText: targetText as string,
      rules,
      reason,
      hash: approvalHash(comment.raw, targetText as string, (targetIndex as number) < lines.length - 1),
    });
  }
  return result;
}
