/*
 * Why: Configuration accepts JSONC while rejecting syntax defects and duplicate keys.
 * How: An iterative scanner and explicit container stack avoid recursive descent.
 * Contract: Every string returns a structured result; content defects never escape as exceptions.
 */

export function parseJsonc(
  text: string,
):
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; message: string; offset: number } {
  throw new Error('Not implemented');
}
