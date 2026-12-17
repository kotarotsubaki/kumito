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
  throw new Error('Not implemented');
}
