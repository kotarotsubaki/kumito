/*
 * Why: The config is JSONC (SPEC-4, REQ-006). `jsonc-parser`'s `parse`, `parseTree` and
 * `visit` recurse (a deeply nested value overflows the stack, turning a config error
 * into a fault) and silently accept duplicate keys, which SPEC-4 rejects.
 *
 * How: One loop over `createScanner(text, false)` tokens with an explicit stack of open
 * containers; no recursion anywhere (parsing, building, duplicate detection, key-path
 * text). `SyntaxKind`/`ScanError` are ambient const enums that `isolatedModules`
 * forbids as values, so this module declares local numeric constants copied from
 * jsonc-parser@3.3.1 `lib/umd/main.d.ts`, each commented with the enum member it
 * mirrors; a drift test asserts the scanner still returns them.
 *
 * Contract:
 * - J-1 (accepted syntax): JSON plus `//` and block comments and trailing commas before
 *   `}` or `]`.
 * - J-2 (defects): any scanner error, unknown token, missing colon, leading or doubled
 *   comma, missing value, content after the top-level value, an empty document (only
 *   trivia or comments), or a top-level value that is not an object.
 * - J-3 (duplicates): two keys of the same object whose decoded strings are equal
 *   ('"a"' and '"a"' collide) are a defect, at any depth.
 * - J-4 (depth): input of any nesting depth that fits in memory is classified exactly as
 *   a shallow one; no RangeError from the call stack.
 * - J-5 (data safety): objects are built with Object.defineProperty (enumerable,
 *   writable, configurable), so `__proto__` and similar keys are ordinary own keys and
 *   no prototype is changed. Numbers are `Number(tokenText)`; strings are the decoded
 *   values.
 */

import { createScanner } from 'jsonc-parser';

const OPEN_BRACE = 1; // SyntaxKind.OpenBraceToken
const CLOSE_BRACE = 2; // SyntaxKind.CloseBraceToken
const OPEN_BRACKET = 3; // SyntaxKind.OpenBracketToken
const CLOSE_BRACKET = 4; // SyntaxKind.CloseBracketToken
const COMMA = 5; // SyntaxKind.CommaToken
const COLON = 6; // SyntaxKind.ColonToken
const NULL = 7; // SyntaxKind.NullKeyword
const TRUE = 8; // SyntaxKind.TrueKeyword
const FALSE = 9; // SyntaxKind.FalseKeyword
const STRING = 10; // SyntaxKind.StringLiteral
const NUMBER = 11; // SyntaxKind.NumericLiteral
const LINE_COMMENT = 12; // SyntaxKind.LineCommentTrivia
const BLOCK_COMMENT = 13; // SyntaxKind.BlockCommentTrivia
const LINE_BREAK = 14; // SyntaxKind.LineBreakTrivia
const WHITESPACE = 15; // SyntaxKind.Trivia
const EOF = 17; // SyntaxKind.EOF

type ObjectFrame = {
  kind: 'object';
  name: string | number | undefined;
  value: Record<string, unknown>;
  keys: Set<string>;
  state: 'keyOrEnd' | 'keyAfterComma' | 'colon' | 'value' | 'commaOrEnd';
  pendingKey: string | undefined;
};

type ArrayFrame = {
  kind: 'array';
  name: string | number | undefined;
  value: unknown[];
  state: 'valueOrEnd' | 'valueAfterComma' | 'value' | 'commaOrEnd';
};

type Frame = ObjectFrame | ArrayFrame;

function pathOf(stack: Frame[], extra?: string): string {
  let path = 'config';
  const names = stack.map((frame) => frame.name);
  if (extra !== undefined) names.push(extra);
  for (const name of names) {
    if (name === undefined) continue;
    if (typeof name === 'number') path += `[${name}]`;
    else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) path += `.${name}`;
    else path += `[${JSON.stringify(name)}]`;
  }
  return path;
}

function scalar(kind: number, raw: string): { handled: true; value: unknown } | { handled: false } {
  if (kind === NULL) return { handled: true, value: null };
  if (kind === TRUE) return { handled: true, value: true };
  if (kind === FALSE) return { handled: true, value: false };
  if (kind === STRING) return { handled: true, value: raw };
  if (kind === NUMBER) return { handled: true, value: Number(raw) };
  return { handled: false };
}

/*
 * Pre: `text` is any string (the BOM, if any, was already removed by the decoder).
 * Post: `{ ok: true, value }` when `text` is J-1 syntax whose top-level value is an
 *   object without any J-2/J-3 defect; `value` holds the whole document.
 *   `{ ok: false, message, offset }` for the first defect in text order: `offset` is the
 *   UTF-16 offset of the defect in `text` (0 <= offset <= text.length), `message` is one
 *   English line naming the key path of the containing value (`levels.foo`,
 *   `globalCss[0]`, `redirects["/a/"]`) and the reason.
 * Failure: never throws for any string (J-4).
 */
export function parseJsonc(
  text: string,
):
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; message: string; offset: number } {
  const scanner = createScanner(text, false);
  const stack: Frame[] = [];
  let root: unknown;
  let hasRoot = false;

  const attach = (value: unknown): void => {
    const parent = stack[stack.length - 1];
    if (parent === undefined) {
      root = value;
      hasRoot = true;
    } else if (parent.kind === 'object') {
      Object.defineProperty(parent.value, parent.pendingKey as string, {
        value,
        enumerable: true,
        writable: true,
        configurable: true,
      });
      parent.pendingKey = undefined;
      parent.state = 'commaOrEnd';
    } else {
      parent.value.push(value);
      parent.state = 'commaOrEnd';
    }
  };

  const close = (): void => {
    const finished = stack.pop() as Frame;
    attach(finished.value);
  };

  const childName = (parent: Frame): string | number =>
    parent.kind === 'object' ? (parent.pendingKey as string) : parent.value.length;

  try {
    while (true) {
      const kind = scanner.scan() as number;
      const offset = scanner.getTokenOffset();
      if ((scanner.getTokenError() as number) !== 0) {
        return { ok: false, message: `${pathOf(stack)}: invalid JSONC token`, offset };
      }
      if (kind === LINE_COMMENT || kind === BLOCK_COMMENT || kind === LINE_BREAK || kind === WHITESPACE) continue;
      if (hasRoot) {
        if (kind === EOF) break;
        return { ok: false, message: 'config: content after the top-level value', offset };
      }
      if (kind === EOF) {
        if (stack.length > 0) return { ok: false, message: `${pathOf(stack)}: unclosed container`, offset };
        return { ok: false, message: 'config: empty document', offset };
      }

      const parent = stack[stack.length - 1];
      if (parent === undefined) {
        if (kind === OPEN_BRACE) {
          stack.push({ kind: 'object', name: undefined, value: {}, keys: new Set(), state: 'keyOrEnd', pendingKey: undefined });
          continue;
        }
        if (kind === OPEN_BRACKET) {
          stack.push({ kind: 'array', name: undefined, value: [], state: 'valueOrEnd' });
          continue;
        }
        const value = scalar(kind, scanner.getTokenValue());
        if (value.handled) {
          root = value.value;
          hasRoot = true;
          continue;
        }
        return { ok: false, message: 'config: expected a top-level object', offset };
      }

      if (parent.kind === 'object' && (parent.state === 'keyOrEnd' || parent.state === 'keyAfterComma')) {
        if (kind === CLOSE_BRACE) {
          close();
          continue;
        }
        if (kind !== STRING) return { ok: false, message: `${pathOf(stack)}: expected an object key`, offset };
        const key = scanner.getTokenValue();
        if (parent.keys.has(key)) return { ok: false, message: `${pathOf(stack, key)}: duplicate key`, offset };
        parent.keys.add(key);
        parent.pendingKey = key;
        parent.state = 'colon';
        continue;
      }
      if (parent.kind === 'object' && parent.state === 'colon') {
        if (kind !== COLON) return { ok: false, message: `${pathOf(stack, parent.pendingKey)}: expected ":"`, offset };
        parent.state = 'value';
        continue;
      }
      if (parent.state === 'commaOrEnd') {
        if (parent.kind === 'object' && kind === CLOSE_BRACE) {
          close();
          continue;
        }
        if (parent.kind === 'array' && kind === CLOSE_BRACKET) {
          close();
          continue;
        }
        if (kind !== COMMA) return { ok: false, message: `${pathOf(stack)}: expected a comma or the container end`, offset };
        parent.state = parent.kind === 'object' ? 'keyAfterComma' : 'valueAfterComma';
        continue;
      }
      if (
        (parent.kind === 'object' && parent.state === 'value') ||
        (parent.kind === 'array' && (parent.state === 'valueOrEnd' || parent.state === 'valueAfterComma' || parent.state === 'value'))
      ) {
        if (parent.kind === 'array' && parent.state !== 'value' && kind === CLOSE_BRACKET) {
          close();
          continue;
        }
        if (kind === OPEN_BRACE) {
          stack.push({ kind: 'object', name: childName(parent), value: {}, keys: new Set(), state: 'keyOrEnd', pendingKey: undefined });
          continue;
        }
        if (kind === OPEN_BRACKET) {
          stack.push({ kind: 'array', name: childName(parent), value: [], state: 'valueOrEnd' });
          continue;
        }
        const value = scalar(kind, scanner.getTokenValue());
        if (!value.handled) return { ok: false, message: `${pathOf(stack)}: expected a value`, offset };
        attach(value.value);
        continue;
      }
      return { ok: false, message: `${pathOf(stack)}: invalid JSONC syntax`, offset };
    }
  } catch {
    return { ok: false, message: `${pathOf(stack)}: invalid JSONC syntax`, offset: scanner.getTokenOffset() };
  }

  if (!hasRoot || root === null || typeof root !== 'object' || Array.isArray(root)) {
    return { ok: false, message: 'config: top-level value must be an object', offset: 0 };
  }
  return { ok: true, value: root as Record<string, unknown> };
}
