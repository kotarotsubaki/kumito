/*
 * Why: another tool's directive must be visible instead of being mistaken for Kumito's.
 *
 * How: test every scanned comment (block and line) with the catalog's normalization and
 * closed, case-sensitive pattern.
 *
 * Contract:
 * - FD-1 (post): one diagnostic per comment whose normalized text starts with a listed
 *   directive (even if it names several), anchored at the comment start, stage source,
 *   `actual` = the whole matched name without a leading `[`.
 * - FD-2 (normalization): trim leading whitespace with String.prototype.trim semantics;
 *   CSS/JS block comments also drop a leading run of `*` and whitespace, JS line comments
 *   of `/` and whitespace.
 * - FD-3: strings, attribute values, raw text and unscanned files never report.
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../../types.ts';
import type { ScannedComment } from '../comments.ts';

const DIRECTIVE = /^(?:eslint-disable(?:-[a-z]+)*|stylelint-disable(?:-[a-z]+)*|prettier-ignore(?:-[a-z]+)*|@ts-ignore|@ts-nocheck|jshint|jslint|htmlhint|\[?html-validate-disable(?:-[a-z]+)*)(?![A-Za-z0-9_-])/;

/** Report foreign directives in one readable source. */
export function foreignDirectives(file: SourceFile, config: EffectiveConfig, comments: ScannedComment[]): Diagnostic[] {
  const found: Diagnostic[] = [];
  for (const comment of comments) {
    let text = comment.body.trimStart();
    if (comment.kind === 'block') text = text.replace(/^[\s*]+/, '');
    if (comment.kind === 'line') text = text.replace(/^[\s/]+/, '');
    const match = DIRECTIVE.exec(text);
    if (match === null) continue;
    found.push({
      ruleId: 'core/foreign-directive', severity: 'error', stage: 'source',
      message: 'The comment starts with a directive of another tool.',
      locations: [{ file: `${config.srcDir}/${file.path}`, start: comment.startPosition, end: comment.endPosition }],
      actual: match[0].replace(/^\[/, ''), expected: null, fix: null,
    });
  }
  return found;
}
