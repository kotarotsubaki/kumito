/*
 * Why: a malformed or forbidden disable directive must never suppress anything.
 *
 * How: validate each candidate (trimmed `body` starting with `kumito-disable`) as a whole
 * against the catalog's seven conditions, using scanned comments, not text search. The form
 * is matched on the trimmed `body`, the delimiters and line conditions on `raw`
 * (comments.ts C-4, C-5). Line texts and the next non-blank line of every line are computed
 * once per file, so each comment costs constant time besides its own length.
 *
 * Contract:
 * - DC-1 (valid iff all): `raw` starts with `<!--` and ends with `-->` in HTML, or is a
 *   block comment in CSS/JS (never `//`); it is on one line (LF/CRLF); only whitespace
 *   elsewhere on that line; the catalog pattern; non-empty trimmed reason; every ID known,
 *   class C and not repeated; a target line (first later line with non-whitespace) exists
 *   and no candidate comment, valid or not, starts on it, including one that ends later.
 * - DC-2 (post): exactly one diagnostic per invalid candidate, anchored at the comment
 *   start, stage source, however many conditions fail. Its message names the first
 *   condition that failed in the validator's own order; callers must not rely on which one
 *   that is (catalog). Other comments give nothing.
 * - DC-3 (failure): an invalid candidate has no effect at all: it suppresses, counts and
 *   matches nothing, and violations of the rules it names remain errors.
 * - DC-4 (malformed HTML): what parse5 turns into a comment is judged like any other. So
 *   `<!kumito-disable ...>`, `</ kumito-disable ...>`, `<!-- kumito-disable ... --!>` and one
 *   ended by EOF are candidates that fail the delimiter condition (REQ-030).
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../../types.ts';
import type { ScannedComment } from '../comments.ts';
import type { ValidDisable } from '../disable.ts';
import type { Registry } from '../registry.ts';

/** Every candidate of the file is in exactly one list, each in source order. */
export type DisableFileResult = { diagnostics: Diagnostic[]; disables: ValidDisable[] };

/**
 * Pre: `comments` is scanComments(file) of the same `file`; `registry` holds the catalog.
 * Post: DC-1 to DC-4. Pure; inputs are not mutated; no comments gives two empty lists.
 */
export declare function scanDisableFile(
  file: SourceFile,
  config: EffectiveConfig,
  registry: Registry,
  comments: ScannedComment[],
): DisableFileResult;
