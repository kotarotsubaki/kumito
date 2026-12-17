/*
 * Why: Only a valid configuration may reach checking or building (SPEC-4, TEST-4).
 * Every defect must be reported at once, as `config/invalid` with the key path, so an
 * AI can fix the file in one pass (REQ-007 to REQ-012).
 *
 * How: Hand-written checks per key (no JSON Schema validator at run time, AGENTS.md),
 * literal file-system lookups for srcDir/globalCss/globalJs, lexical comparisons for
 * outDir, then one EffectiveConfig with every default filled.
 *
 * Contract:
 * - V-1 (completeness): every defect found is one `config/invalid` diagnostic
 *   (configInvalid) whose message starts with the key path (`levels.foo`,
 *   `globalCss[0]`, `redirects["/a/"]`, `approvals[1].hash`); at least one when invalid.
 * - V-2 (depth safety): a wrong-typed value (including null) is reported by its JSON type
 *   name only; its contents are never traversed, copied or stringified. `rules` values
 *   are only tested for string-or-plain-object. So nesting depth never matters
 *   (REQ-006: a 10,000-deep `rules` value is accepted unchanged).
 * - V-3 (literal paths): config paths are compared literally: no case folding, no
 *   Unicode normalization, no symlink resolution of the path text (REQ-008).
 * - V-4 (actual/expected/fix): `actual` is the string itself for a string value, else the
 *   JSON type name (array, object, number, boolean, null); `expected` a short form
 *   description; `fix` a hint where one is obvious, else null.
 * - V-5 (failure): content defects never throw. In existence checks, an error meaning
 *   the target does not exist or cannot be resolved (ENOENT, ENOTDIR, ELOOP from a link
 *   loop, ENAMETOOLONG; libuv maps the Windows equivalents to these codes) is absence:
 *   srcDir/globalCss/globalJs get `config/invalid` (stage config), never a fault (S1-4).
 *   Only genuine I/O failures (EACCES, EIO, ...) propagate (load.ts L-5 makes a fault).
 */

import type { Diagnostic, EffectiveConfig } from '../types.ts';

/*
 * Post (REQ-008): true iff `s` is non-empty, has no '\', and splitting on '/' yields no
 * empty, '.' or '..' segment. So leading './', leading '/', trailing '/' and '//' are
 * false. Pure.
 */
export function isConfigPath(s: string): boolean {
  throw new Error('Not implemented');
}

/*
 * Post (SPEC-13 as stated by the catalog `files/*` notes, OQ-4): true iff some
 * '/'-separated segment starts with '.' or equals 'Thumbs.db' or 'desktop.ini'
 * (exact case). Pure. Exported so U2 reuses the same predicate.
 */
export function isIgnoredPath(s: string): boolean {
  throw new Error('Not implemented');
}

/*
 * Pre: `base` is an absolute directory path; `rel` satisfies isConfigPath.
 * Post: true iff every segment of `rel` is found by `readdirSync` of its parent with an
 *   exact code-point match (so `A.css` does not find `a.css` on case-insensitive file
 *   systems), and the final entry, following links (`statSync`), is a regular file
 *   (`kind: 'file'`) or a directory (`kind: 'directory'`).
 * Failure: ENOENT, ENOTDIR, ELOOP or ENAMETOOLONG on the way (readdirSync or statSync)
 *   -> false, so a target behind a symlink loop is missing, not a fault. Any other error
 *   (EACCES, EIO, ...) is thrown unchanged (V-5).
 */
export function existsLiterally(base: string, rel: string, kind: 'file' | 'directory'): boolean {
  throw new Error('Not implemented');
}

/*
 * Pre: `a` and `b` are absolute, already resolved paths in the same `sep` convention
 *   (default `path.sep`).
 * Post: true iff `a !== b` and `a` starts with `b + sep`, where a `b` that already ends
 *   with `sep` (a file-system root such as '/' or 'C:\') gets no second separator.
 *   Lexical only; pure.
 */
export function isInside(a: string, b: string, sep?: string): boolean {
  throw new Error('Not implemented');
}

/*
 * Pre: `value` is the parsed top-level object (parseJsonc); `projectRoot` is the
 *   absolute directory holding the config file.
 * Post, valid: `{ ok: true, config }` where config has every SPEC-12 default
 *   (REQ-012): preset 'internal-docs', levels {}, lang null, srcDir 'src', outDir
 *   'dist', basePath '', [] for globalCss, globalJs, pageJs, allowExternalResources,
 *   approvals, {} for redirects and rules, allowExternalRedirects false, projectRoot as
 *   given. `$schema` is dropped. Written values are kept exactly as written (paths in
 *   config form, external redirect URLs byte-for-byte, lang not canonicalized).
 *   Approvals are copied with only their four keys; `rules` is the parsed object itself,
 *   cast to Record<string, RuleValue> at this single boundary (ids and values are U4a's).
 * Post, invalid: `{ ok: false, diagnostics }` with every defect (V-1), never a partial
 *   config. Rules:
 *   - keys: only the 16 SPEC-4 keys; any other (e.g. dev, ignore, minify) is unknown.
 *     `siteUrl` is required. null is a wrong type for every key.
 *   - $schema string; preset one of internal-docs/public-docs/relaxed/strict; levels an
 *     object with keys among the 7 axes and values relaxed/standard/strict.
 *   - lang: a string for which Intl.getCanonicalLocales does not throw ('' invalid).
 *   - siteUrl: URL.canParse, protocol http: or https:, and new URL(v).origin === v.
 *   - basePath: '' or '/seg' repeated, seg = ^[a-z0-9]+(-[a-z0-9]+)*$, no trailing '/'.
 *   - srcDir: config path naming an existing directory under the project root.
 *   - outDir (OQ-2): config-path segments with '..' allowed only as a leading run.
 *     Resolved lexically against the project root, invalid when equal to or inside
 *     srcDir, an ancestor of srcDir, equal to the project root or an ancestor of it
 *     ('..' past the file-system root resolves to the root, hence an ancestor). The
 *     srcDir comparisons are skipped when srcDir itself is invalid.
 *   - globalCss / globalJs: arrays of config paths ending in .css / .js, not ignored,
 *     no repeated string, each an existing regular file under srcDir (existence skipped
 *     when srcDir is invalid or the entry already failed); order kept.
 *   - pageJs: array of config paths ending in .html without any of * ? [ ] { };
 *     existence, page-ness, .js sibling and duplicates are not checked here.
 *   - redirects: object; keys '/' + one or more name-grammar segs each followed by '/';
 *     values '/' or the same in-site form, or, only when the final
 *     allowExternalRedirects is true (key order irrelevant), an external value: raw
 *     string begins with 'https://' ASCII case-insensitively (OQ-9), new URL succeeds
 *     with protocol https:, empty username and password. A wrong-typed
 *     allowExternalRedirects is reported once and external values are then judged as
 *     without permission.
 *   - allowExternalRedirects boolean; allowExternalResources array of unique canonical
 *     https: origins (siteUrl test with https: only).
 *   - rules: object whose every value is a string or a non-array, non-null object.
 *   - approvals: array of objects with exactly the string keys file (config path), rule,
 *     reason (non-empty after trim), hash (^sha256:[0-9a-f]{64}$); an element equal in
 *     all four fields to an earlier one is invalid.
 * Failure: V-5. `value` is never mutated.
 */
export function validateConfig(
  value: Record<string, unknown>,
  projectRoot: string,
): { ok: true; config: EffectiveConfig } | { ok: false; diagnostics: Diagnostic[] } {
  throw new Error('Not implemented');
}
