/*
 * Why: another tool's directive must be visible instead of being mistaken for Kumito's.
 *
 * How: test the `body` of every scanned comment with the catalog's normalization, chosen
 * by the comment's `kind`, and its closed, case-sensitive pattern.
 *
 * Contract:
 * - FD-1 (post): one diagnostic per comment whose normalized text starts with a listed
 *   directive (even if it names several), in source order, anchored at the comment start,
 *   stage source, `actual` = the whole matched name without a leading `[`.
 * - FD-2 (normalization): remove leading whitespace; `block` comments also drop a leading
 *   run of `*` and whitespace, `line` comments one of `/` and whitespace. Whitespace is the
 *   String.prototype.trim set in both steps (U+00A0, U+3000 and U+000B included).
 * - FD-3: strings, attribute values, raw text and unscanned files never report.
 * - FD-4 (repaired HTML): `body` is the parser's data, so `<!-- htmlhint--` at EOF,
 *   `<!-- htmlhint--!>`, `<!htmlhint>` and `</ jslint>` report like normal comments
 *   (REQ-029, REQ-030).
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../../types.ts';
import type { ScannedComment } from '../comments.ts';

/** Pre: `comments` is scanComments(file) of the same `file`. Post: FD-1 to FD-4. Pure. */
export declare function foreignDirectives(
  file: SourceFile,
  config: EffectiveConfig,
  comments: ScannedComment[],
): Diagnostic[];
