/*
 * Why: Every diagnostic location uses SPEC-8 positions: 1-based lines and 1-based
 * columns counted in Unicode code points, while JS strings are indexed in UTF-16 units
 * (REQ-016). One shared converter keeps every unit's columns identical.
 *
 * How: `positionsOf` scans the text once for line starts; each lookup is a binary
 * search over them plus a code point count from the line start to the offset.
 *
 * Contract:
 * - P-1 (line breaks): only `\n` ends a line. CRLF is therefore one break; a lone CR,
 *   U+2028 and U+2029 are ordinary characters and do not start a new line.
 * - P-2 (columns): column = 1 + number of code points in [lineStart, offset). A valid
 *   surrogate pair is one code point; a lone (high or low) surrogate is one code point.
 * - P-3 (inside a pair): an offset pointing at the low half of a valid pair maps to the
 *   position of that pair's start.
 * - P-4 (end positions): `text.length` is a valid offset, giving the position just after
 *   the last character. Example: in `a\r\nb\r\n😀x`, the offset of `x` maps to
 *   {line: 3, column: 2} and the offset after `x` to {line: 3, column: 3}.
 * - P-5 (failure): an offset that is not an integer or lies outside [0, text.length]
 *   throws RangeError. That is a caller bug, never a diagnostic.
 * - P-6 (purity): the returned function is pure and deterministic; neither function
 *   writes output or touches the file system.
 */

import type { Position } from '../types.ts';

/*
 * Pre: `text` is any string (possibly empty, possibly with lone surrogates).
 * Post: returns `(offset) => Position` satisfying P-1 to P-5 for that `text`.
 * Failure: never throws itself; only the returned function throws (P-5).
 */
export function positionsOf(text: string): (offset: number) => Position {
  throw new Error('Not implemented');
}
