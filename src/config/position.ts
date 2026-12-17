/*
 * Why: Diagnostics use 1-based lines and Unicode-code-point columns.
 * How: Line starts are precomputed and lookups use binary search.
 * Contract: Valid UTF-16 offsets map deterministically; invalid offsets throw RangeError.
 */

import type { Position } from '../types.ts';

export function positionsOf(text: string): (offset: number) => Position {
  throw new Error('Not implemented');
}
