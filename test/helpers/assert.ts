/*
 * Assertion helpers that are safe on very deep values (C1-3).
 *
 * Rule for every test file: a failure message is built only inside the failing branch,
 * never as an eagerly evaluated argument, and it never JSON.stringify's or interpolates
 * an unbounded value. Deep values are measured and built iteratively, never with
 * deepStrictEqual or recursion, so a passing assertion on a 10,000-deep value cannot
 * throw.
 */

import assert from 'node:assert/strict';
import { inspect } from 'node:util';

/** A bounded, depth-safe, one-line description of any value (at most 2,000 characters). */
export function summarize(value: unknown): string {
  return inspect(value, { depth: 3, maxArrayLength: 20, maxStringLength: 200, breakLength: Infinity }).slice(0, 2000);
}

/** Fails with `message()` (built only now) unless `condition` holds. */
export function check(condition: boolean, message: () => string): asserts condition {
  if (!condition) assert.fail(message());
}

/** Narrows a `{ kind }` union; the failure message is built only on failure. */
export function expectKind<R extends { kind: string }, K extends R['kind']>(result: R, kind: K, context: string): Extract<R, { kind: K }> {
  if (result.kind !== kind) assert.fail(`${context}: expected kind ${kind}, got ${summarize(result)}`);
  return result as Extract<R, { kind: K }>;
}

/** Strict equality of two primitive values with a lazily built message. */
export function same(actual: unknown, expected: unknown, context: string): void {
  if (!Object.is(actual, expected)) assert.fail(`${context}: expected ${summarize(expected)}, got ${summarize(actual)}`);
}

/**
 * The nesting depth of objects and arrays in `value`, measured iteratively: 0 for a
 * primitive, 1 for `{}` or `[]`, 1 + the deepest child otherwise.
 */
export function depthOf(value: unknown): number {
  let max = 0;
  const stack: [unknown, number][] = [[value, 0]];
  while (stack.length > 0) {
    const [node, depth] = stack.pop() as [unknown, number];
    if (node === null || typeof node !== 'object') continue;
    const here = depth + 1;
    if (here > max) max = here;
    for (const child of Object.values(node as Record<string, unknown>)) stack.push([child, here]);
  }
  return max;
}

/** `[[[ ... leaf ... ]]]` nested `depth` arrays deep, built without recursion. */
export function nestedArray(depth: number, leaf: unknown = 'en'): unknown {
  let value: unknown = leaf;
  for (let i = 0; i < depth; i += 1) value = [value];
  return value;
}

/** `{ a: { a: { ... leaf ... } } }` nested `depth` objects deep, built without recursion. */
export function nestedObject(depth: number, leaf: unknown = { level: 'strict' }): unknown {
  let value: unknown = leaf;
  for (let i = 0; i < depth; i += 1) value = { a: value };
  return value;
}

/**
 * Walks the `a` chain of a value built like `nestedObject` iteratively and returns the
 * number of `a` links and the leaf.
 */
export function walkChain(value: unknown): { links: number; leaf: unknown } {
  let node = value;
  let links = 0;
  while (node !== null && typeof node === 'object' && Object.prototype.hasOwnProperty.call(node, 'a')) {
    node = (node as { a: unknown }).a;
    links += 1;
  }
  return { links, leaf: node };
}
