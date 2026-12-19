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

import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Approval, Diagnostic, EffectiveConfig, Level, Preset, RuleValue } from '../types.ts';
import { configInvalid } from './diagnostics.ts';

const AXES = new Set(['html', 'a11y', 'seo', 'css', 'js', 'files', 'site']);
const LEVELS = new Set(['relaxed', 'standard', 'strict']);
const PRESETS = new Set(['internal-docs', 'public-docs', 'relaxed', 'strict']);
const TOP_LEVEL_KEYS = new Set([
  '$schema',
  'preset',
  'levels',
  'lang',
  'srcDir',
  'outDir',
  'siteUrl',
  'basePath',
  'globalCss',
  'globalJs',
  'pageJs',
  'redirects',
  'allowExternalRedirects',
  'allowExternalResources',
  'rules',
  'approvals',
]);
const NAME = '[a-z0-9]+(?:-[a-z0-9]+)*';
const BASE_PATH = new RegExp(`^(?:/${NAME})*$`);
const REDIRECT_KEY = new RegExp(`^(?:/${NAME})+/$`);
const REDIRECT_VALUE = new RegExp(`^/(?:${NAME}/)*$`);
const MISSING_TARGET_CODES = new Set(['ENOENT', 'ENOTDIR', 'ELOOP', 'ENAMETOOLONG']);

/*
 * Why: the validation (overlap with srcDir and the project root) and the session (#11,
 * which creates and cleans the directory) must agree on the same absolute path, so both
 * use this one function instead of joining the segments twice (REQ-022).
 * Contract: Pre: `projectRoot` is absolute; `outDir` is a config path already accepted by
 *   the outDir rule (`..` only as a leading run, no '\\', no empty or '.' segment).
 * Post: `path.join(projectRoot, ...outDir.split('/'))`, lexical only: no file-system
 *   access, no realpath. Pure; never throws for such input.
 */
export function resolveOutDir(projectRoot: string, outDir: string): string {
  return join(projectRoot, ...outDir.split('/'));
}

/*
 * Post (REQ-008): true iff `s` is non-empty, has no '\', and splitting on '/' yields no
 * empty, '.' or '..' segment. So leading './', leading '/', trailing '/' and '//' are
 * false. Pure.
 */
export function isConfigPath(s: string): boolean {
  return s !== '' && !s.includes('\\') && s.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

/*
 * Post (SPEC-13 as stated by the catalog `files/*` notes, OQ-4): true iff some
 * '/'-separated segment starts with '.' or equals 'Thumbs.db' or 'desktop.ini'
 * (exact case). Pure. Exported so U2 reuses the same predicate.
 */
export function isIgnoredPath(s: string): boolean {
  return s.split('/').some((segment) => segment.startsWith('.') || segment === 'Thumbs.db' || segment === 'desktop.ini');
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
  let current = base;
  try {
    for (const segment of rel.split('/')) {
      if (!readdirSync(current).includes(segment)) return false;
      current = join(current, segment);
    }
    const stat = statSync(current);
    return kind === 'file' ? stat.isFile() : stat.isDirectory();
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code !== undefined && MISSING_TARGET_CODES.has(code)) return false;
    throw error;
  }
}

/*
 * Pre: `a` and `b` are absolute, already resolved paths in the same `sep` convention
 *   (default `path.sep`).
 * Post: true iff `a !== b` and `a` starts with `b + sep`, where a `b` that already ends
 *   with `sep` (a file-system root such as '/' or 'C:\') gets no second separator.
 *   Lexical only; pure.
 */
export function isInside(a: string, b: string, sep = process.platform === 'win32' ? '\\' : '/'): boolean {
  if (a === b) return false;
  return a.startsWith(b.endsWith(sep) ? b : b + sep);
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
 *   - outDir: config-path segments; `..` segments are allowed only as a leading run
 *     (settled rule, formerly OQ-2).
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
  const diagnostics: Diagnostic[] = [];
  const isRecord = (input: unknown): input is Record<string, unknown> =>
    input !== null && typeof input === 'object' && !Array.isArray(input);
  const actual = (input: unknown): string => {
    if (typeof input === 'string') return input;
    if (input === null) return 'null';
    if (Array.isArray(input)) return 'array';
    return typeof input;
  };
  const bad = (key: string, reason: string, input: unknown, expected: string, fix: string | null = null): void => {
    diagnostics.push(configInvalid(`${key}: ${reason}`, actual(input), expected, fix));
  };
  const canonicalOrigin = (input: string, protocols: string[]): boolean => {
    try {
      const url = new URL(input);
      return protocols.includes(url.protocol) && url.origin === input;
    } catch {
      return false;
    }
  };

  for (const key of Object.keys(value)) {
    if (!TOP_LEVEL_KEYS.has(key)) bad(key, 'unknown key', value[key], 'remove this key');
  }
  if ('$schema' in value && typeof value.$schema !== 'string') bad('$schema', 'must be a string', value.$schema, 'a string');
  if ('preset' in value && (typeof value.preset !== 'string' || !PRESETS.has(value.preset))) {
    bad('preset', 'unknown preset', value.preset, 'internal-docs, public-docs, relaxed, or strict');
  }
  if ('levels' in value) {
    if (!isRecord(value.levels)) bad('levels', 'must be an object', value.levels, 'an object');
    else {
      for (const [axis, level] of Object.entries(value.levels)) {
        if (!AXES.has(axis)) bad(`levels.${axis}`, 'unknown axis', level, 'html, a11y, seo, css, js, files, or site');
        else if (typeof level !== 'string' || !LEVELS.has(level)) bad(`levels.${axis}`, 'unknown level', level, 'relaxed, standard, or strict');
      }
    }
  }
  if ('lang' in value) {
    if (typeof value.lang !== 'string') bad('lang', 'must be a BCP 47 string', value.lang, 'a BCP 47 language tag');
    else {
      try {
        Intl.getCanonicalLocales(value.lang);
      } catch {
        bad('lang', 'is not a BCP 47 language tag', value.lang, 'a BCP 47 language tag');
      }
    }
  }
  if (!('siteUrl' in value)) {
    diagnostics.push(configInvalid('siteUrl: required', null, 'a canonical http:// or https:// origin'));
  } else if (typeof value.siteUrl !== 'string' || !canonicalOrigin(value.siteUrl, ['http:', 'https:'])) {
    bad('siteUrl', 'must be a canonical origin', value.siteUrl, 'a canonical http:// or https:// origin');
  }
  if ('basePath' in value && (typeof value.basePath !== 'string' || !BASE_PATH.test(value.basePath))) {
    bad('basePath', 'invalid base path', value.basePath, '"" or /seg(/seg)* with lower-case name segments', 'remove the trailing "/"');
  }

  const srcDir = value.srcDir === undefined ? 'src' : value.srcDir;
  let srcDirValid = true;
  if (typeof srcDir !== 'string' || !isConfigPath(srcDir)) {
    bad('srcDir', 'invalid config path', srcDir, 'a relative config path naming an existing directory');
    srcDirValid = false;
  }
  const srcDirText = typeof srcDir === 'string' ? srcDir : 'src';
  const srcAbsolute = join(projectRoot, ...srcDirText.split('/'));
  if (srcDirValid && !existsLiterally(projectRoot, srcDirText, 'directory')) {
    bad('srcDir', 'directory does not exist', srcDir, 'an existing directory inside the project root');
    srcDirValid = false;
  }

  const outDir = value.outDir === undefined ? 'dist' : value.outDir;
  let outDirValid = typeof outDir === 'string' && outDir !== '' && !outDir.includes('\\');
  const outSegments = typeof outDir === 'string' ? outDir.split('/') : [];
  let sawNormalSegment = false;
  for (const segment of outSegments) {
    if (segment === '' || segment === '.' || (segment === '..' && sawNormalSegment)) outDirValid = false;
    if (segment !== '..') sawNormalSegment = true;
  }
  if (!outDirValid) bad('outDir', 'invalid output path', outDir, 'a relative path with .. only as a leading run');
  if (outDirValid && typeof outDir === 'string') {
    const outAbsolute = resolveOutDir(projectRoot, outDir);
    const overlapsRoot = outAbsolute === projectRoot || isInside(projectRoot, outAbsolute);
    const overlapsSource = srcDirValid &&
      (outAbsolute === srcAbsolute || isInside(outAbsolute, srcAbsolute) || isInside(srcAbsolute, outAbsolute));
    if (overlapsRoot || overlapsSource) {
      bad('outDir', 'unsafe overlap with the project or source directory', outDir, 'an output path outside srcDir and not an ancestor of the project or srcDir');
    }
  }

  const fileList = (key: 'globalCss' | 'globalJs', extension: string): string[] => {
    const input = value[key];
    if (input === undefined) return [];
    if (!Array.isArray(input)) {
      bad(key, 'must be an array', input, `an array of existing .${extension} config paths`);
      return [];
    }
    const result: string[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < input.length; i += 1) {
      const entry = input[i];
      const pathKey = `${key}[${i}]`;
      if (typeof entry !== 'string' || !isConfigPath(entry) || !entry.endsWith(`.${extension}`) || isIgnoredPath(entry)) {
        bad(pathKey, 'invalid or ignored source path', entry, `a non-ignored config path ending in .${extension}`);
        continue;
      }
      if (seen.has(entry)) {
        bad(pathKey, 'duplicate path', entry, 'unique paths');
        continue;
      }
      seen.add(entry);
      result.push(entry);
      if (srcDirValid && !existsLiterally(srcAbsolute, entry, 'file')) {
        bad(pathKey, 'file does not exist', entry, `an existing .${extension} file relative to srcDir`);
      }
    }
    return result;
  };
  const globalCss = fileList('globalCss', 'css');
  const globalJs = fileList('globalJs', 'js');

  const pageJs: string[] = [];
  if (value.pageJs !== undefined) {
    if (!Array.isArray(value.pageJs)) bad('pageJs', 'must be an array', value.pageJs, 'an array of .html config paths');
    else {
      for (let i = 0; i < value.pageJs.length; i += 1) {
        const entry = value.pageJs[i];
        if (typeof entry !== 'string' || !isConfigPath(entry) || !entry.endsWith('.html') || /[*?\[\]{}]/.test(entry)) {
          bad(`pageJs[${i}]`, 'invalid page path', entry, 'a non-glob config path ending in .html');
        } else pageJs.push(entry);
      }
    }
  }

  const redirects: Record<string, string> = {};
  if (value.redirects !== undefined) {
    if (!isRecord(value.redirects)) bad('redirects', 'must be an object', value.redirects, 'an object of in-site redirects');
    else {
      for (const [from, to] of Object.entries(value.redirects)) {
        const key = `redirects[${JSON.stringify(from)}]`;
        if (!REDIRECT_KEY.test(from)) {
          bad(key, 'invalid old URL path', from, '/seg(/seg)*/ with lower-case name segments');
          continue;
        }
        if (typeof to !== 'string') {
          bad(key, 'redirect target must be a string', to, 'an in-site path or permitted https:// URL');
          continue;
        }
        let validTarget = REDIRECT_VALUE.test(to);
        if (!validTarget && value.allowExternalRedirects === true && /^https:\/\//i.test(to)) {
          try {
            const url = new URL(to);
            validTarget = url.protocol === 'https:' && url.username === '' && url.password === '';
          } catch {
            validTarget = false;
          }
        }
        if (!validTarget) {
          bad(key, 'invalid or unpermitted redirect target', to, 'an in-site path or an https:// URL allowed by allowExternalRedirects');
          continue;
        }
        Object.defineProperty(redirects, from, { value: to, enumerable: true, writable: true, configurable: true });
      }
    }
  }
  if ('allowExternalRedirects' in value && typeof value.allowExternalRedirects !== 'boolean') {
    bad('allowExternalRedirects', 'must be a boolean', value.allowExternalRedirects, 'a boolean');
  }

  const allowExternalResources: string[] = [];
  if (value.allowExternalResources !== undefined) {
    if (!Array.isArray(value.allowExternalResources)) {
      bad('allowExternalResources', 'must be an array', value.allowExternalResources, 'an array of unique canonical https:// origins');
    } else {
      const seen = new Set<string>();
      for (let i = 0; i < value.allowExternalResources.length; i += 1) {
        const entry = value.allowExternalResources[i];
        const key = `allowExternalResources[${i}]`;
        if (typeof entry !== 'string' || !canonicalOrigin(entry, ['https:'])) {
          bad(key, 'must be a canonical https:// origin', entry, 'a canonical https:// origin');
          continue;
        }
        if (seen.has(entry)) {
          bad(key, 'duplicate origin', entry, 'unique origins');
          continue;
        }
        seen.add(entry);
        allowExternalResources.push(entry);
      }
    }
  }

  if (value.rules !== undefined) {
    if (!isRecord(value.rules)) bad('rules', 'must be an object', value.rules, 'an object whose values are strings or objects');
    else {
      for (const [id, ruleValue] of Object.entries(value.rules)) {
        if (typeof ruleValue !== 'string' && !isRecord(ruleValue)) {
          bad(`rules[${JSON.stringify(id)}]`, 'rule value must be a string or object', ruleValue, 'a string or object');
        }
      }
    }
  }

  if (value.approvals !== undefined) {
    if (!Array.isArray(value.approvals)) bad('approvals', 'must be an array', value.approvals, 'an array of approval objects');
    else {
      const seen = new Set<string>();
      const required = ['file', 'rule', 'reason', 'hash'];
      for (let i = 0; i < value.approvals.length; i += 1) {
        const item = value.approvals[i];
        const key = `approvals[${i}]`;
        if (!isRecord(item)) {
          bad(key, 'must be an object', item, 'an approval object');
          continue;
        }
        const keys = Object.keys(item);
        if (keys.length !== required.length || required.some((field) => !(field in item))) {
          bad(key, 'must have exactly file, rule, reason, and hash', item, 'exactly file, rule, reason, and hash');
          continue;
        }
        let valid = true;
        for (const field of required) {
          if (typeof item[field] !== 'string') {
            bad(`${key}.${field}`, 'must be a string', item[field], 'a string');
            valid = false;
          }
        }
        if (!valid) continue;
        const approval = item as unknown as Approval;
        if (!isConfigPath(approval.file)) {
          bad(`${key}.file`, 'invalid config path', approval.file, 'a config path relative to the project root');
          valid = false;
        }
        if (approval.reason.trim() === '') {
          bad(`${key}.reason`, 'must not be blank', approval.reason, 'a non-empty reason after trimming');
          valid = false;
        }
        if (!/^sha256:[0-9a-f]{64}$/.test(approval.hash)) {
          bad(`${key}.hash`, 'invalid approval hash', approval.hash, 'sha256: followed by 64 lower-case hex digits');
          valid = false;
        }
        const identity = JSON.stringify([approval.file, approval.rule, approval.reason, approval.hash]);
        if (seen.has(identity)) {
          bad(key, 'duplicate approval', approval.reason, 'approvals unique in all four fields');
          valid = false;
        }
        if (valid) seen.add(identity);
      }
    }
  }

  if (diagnostics.length > 0) return { ok: false, diagnostics };
  const approvals: Approval[] = Array.isArray(value.approvals)
    ? value.approvals.map((item) => {
        const approval = item as Approval;
        return { file: approval.file, rule: approval.rule, reason: approval.reason, hash: approval.hash };
      })
    : [];
  const config: EffectiveConfig = {
    projectRoot,
    srcDir: srcDirText,
    outDir: outDir as string,
    siteUrl: value.siteUrl as string,
    basePath: (value.basePath ?? '') as string,
    preset: (value.preset ?? 'internal-docs') as Preset,
    levels: { ...(value.levels as EffectiveConfig['levels'] | undefined) },
    lang: typeof value.lang === 'string' ? value.lang : null,
    globalCss,
    globalJs,
    pageJs,
    redirects,
    allowExternalRedirects: (value.allowExternalRedirects ?? false) as boolean,
    allowExternalResources,
    rules: (value.rules ?? {}) as Record<string, RuleValue>,
    approvals,
  };
  return { ok: true, config };
}
