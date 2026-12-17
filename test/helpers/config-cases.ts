/*
 * The shared config corpus of the config and Schema tests (SPEC-4, SPEC-11, TEST-4,
 * TEST-9).
 *
 * Every case is a config file text that is written as `kumito.config.jsonc` into a
 * scratch copy of `test/fixtures/config-base/` (src/index.html, a.css, b.css, app.js,
 * .hidden.css, sub/c.css), plus the case's extra `files`.
 *
 * Invalid cases carry:
 * - `key`: a key path the config/invalid message must name (omitted for pure syntax
 *   errors, whose message gives a line and column instead);
 * - `schema`: 'reject' when the condition is one the JSON Schema can express (shape,
 *   type, enum, pattern, required, additionalProperties, uniqueItems), so the shipped
 *   Schema must reject it too; 'runtime-only' when it depends on existence, overlap,
 *   canonical origins, BCP 47, URL parsing, duplicate JSONC keys or syntax (SPEC-11:
 *   checked only by the runtime validation). Credentials (userinfo) are expressible
 *   and are 'reject' (C1-9);
 * - `test4`: true for the cases TEST-4 names;
 * - `keyMode`: 'prefix' when a validation message must start with `key` (validate.ts
 *   V-1); 'includes' for JSONC parse defects, whose message names the key path of the
 *   containing value somewhere in its one line.
 * Valid cases must be accepted by both the runtime validation and the Schema.
 */

import { writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { TestContext } from 'node:test';
import { copyFixture, writeTree } from './layout.ts';

export type InvalidCase = {
  name: string;
  text: string;
  /** The JSON value of `text`, when `text` is plain JSON (Schema input). */
  value?: unknown;
  key?: string;
  keyMode: 'prefix' | 'includes';
  schema: 'reject' | 'runtime-only';
  test4?: boolean;
  files?: Record<string, string>;
};

export type ValidCase = {
  name: string;
  text: string;
  value?: unknown;
  files?: Record<string, string>;
};

export const SITE = 'https://example.com';
export const HASH = 'sha256:' + '0123456789abcdef'.repeat(4);
export const APPROVAL = { file: 'src/index.html', rule: 'css/no-important', reason: 'legacy theme', hash: HASH };

/** The files of test/fixtures/config-base/ (kept here so tests can assert the fixture). */
export const CONFIG_BASE_FILES = ['src/.hidden.css', 'src/a.css', 'src/app.js', 'src/b.css', 'src/index.html', 'src/sub/c.css'];

const cfg = (extra: Record<string, unknown>): Record<string, unknown> => ({ siteUrl: SITE, ...extra });

function bad(
  name: string,
  value: unknown,
  key: string | undefined,
  schema: 'reject' | 'runtime-only',
  more: { test4?: boolean; files?: Record<string, string> } = {},
): InvalidCase {
  const c: InvalidCase = { name, text: JSON.stringify(value, null, 2), value, keyMode: 'prefix', schema, ...more };
  if (key !== undefined) c.key = key;
  return c;
}

function badText(name: string, text: string, key?: string, more: { test4?: boolean; keyMode?: 'prefix' | 'includes' } = {}): InvalidCase {
  const c: InvalidCase = { name, text, keyMode: 'includes', schema: 'runtime-only', ...more };
  if (key !== undefined) c.key = key;
  return c;
}

function good(name: string, value: unknown, files?: Record<string, string>): ValidCase {
  const c: ValidCase = { name, text: JSON.stringify(value, null, 2), value };
  if (files !== undefined) c.files = files;
  return c;
}

/** `[[[ ... "en" ... ]]]` nested `depth` arrays deep, built without recursion. */
export function deepArrayText(depth: number): string {
  return '['.repeat(depth) + '"en"' + ']'.repeat(depth);
}

/** `{"a":{"a":{ ... {"level":"strict"} ... }}}` nested `depth` objects deep. */
export function deepObjectText(depth: number): string {
  return '{"a":'.repeat(depth) + '{"level":"strict"}' + '}'.repeat(depth);
}

const T4 = { test4: true };

export const INVALID_CASES: InvalidCase[] = [
  // ---- TEST-4, in the order the request lists them ----
  bad('TEST-4 unknown key', cfg({ unknownKey: true }), 'unknownKey', 'reject', T4),
  bad('TEST-4 wrong type (preset is a number)', cfg({ preset: 1 }), 'preset', 'reject', T4),
  badText('TEST-4 duplicate key', '{"siteUrl":"https://a.com","siteUrl":"https://b.com"}', 'siteUrl', T4),
  badText('TEST-4 syntax error', '{\n  "siteUrl": "https://example.com",\n  "preset": \n}\n', undefined, T4),
  bad('TEST-4 no siteUrl', {}, 'siteUrl', 'reject', T4),
  bad('TEST-4 siteUrl with a path', cfg({ siteUrl: 'https://example.com/docs' }), 'siteUrl', 'reject', T4),
  bad('TEST-4 basePath with a trailing /', cfg({ basePath: '/docs/' }), 'basePath', 'reject', T4),
  bad('TEST-4 a nonexistent globalCss', cfg({ globalCss: ['missing.css'] }), 'globalCss[0]', 'runtime-only', T4),
  bad('TEST-4 preset "recommended"', cfg({ preset: 'recommended' }), 'preset', 'reject', T4),
  bad('TEST-4 levels.seo "off"', cfg({ levels: { seo: 'off' } }), 'levels.seo', 'reject', T4),
  bad('TEST-4 levels.foo', cfg({ levels: { foo: 'strict' } }), 'levels.foo', 'reject', T4),
  bad('TEST-4 a numeric value in rules', cfg({ rules: { 'css/no-important': 1 } }), 'rules', 'reject', T4),
  bad('TEST-4 approvals hash in uppercase hex', cfg({ approvals: [{ ...APPROVAL, hash: 'sha256:' + 'ABCDEF0123456789'.repeat(4) }] }), 'approvals[0]', 'reject', T4),
  bad('TEST-4 siteUrl "https://Example.com"', cfg({ siteUrl: 'https://Example.com' }), 'siteUrl', 'runtime-only', T4),
  bad('TEST-4 siteUrl "https://example.com:443"', cfg({ siteUrl: 'https://example.com:443' }), 'siteUrl', 'runtime-only', T4),
  bad('TEST-4 globalCss ["./a.css"]', cfg({ globalCss: ['./a.css'] }), 'globalCss[0]', 'reject', T4),
  bad('TEST-4 globalCss ["a/../b.css"]', cfg({ globalCss: ['a/../b.css'] }), 'globalCss[0]', 'reject', T4),
  bad('TEST-4 globalCss [".hidden.css"] (exists but ignored)', cfg({ globalCss: ['.hidden.css'] }), 'globalCss[0]', 'reject', T4),
  bad('TEST-4 srcDir "."', cfg({ srcDir: '.' }), 'srcDir', 'reject', T4),
  bad('TEST-4 redirects key "/a//b/"', cfg({ redirects: { '/a//b/': '/' } }), 'redirects', 'reject', T4),
  bad('TEST-4 redirects key "/a/?x"', cfg({ redirects: { '/a/?x': '/' } }), 'redirects', 'reject', T4),
  bad('TEST-4 redirects key "/"', cfg({ redirects: { '/': '/new/' } }), 'redirects', 'reject', T4),
  bad('TEST-4 lang "en_US!"', cfg({ lang: 'en_US!' }), 'lang', 'runtime-only', T4),
  bad('TEST-4 approvals reason of only whitespace', cfg({ approvals: [{ ...APPROVAL, reason: '   ' }] }), 'approvals[0]', 'reject', T4),
  bad('TEST-4 two identical approvals', cfg({ approvals: [APPROVAL, { ...APPROVAL }] }), 'approvals', 'reject', T4),

  // ---- top-level keys ----
  ...['dev', 'diagnostics', 'output', 'stripComments', 'minify', 'ignore', 'sitemap', 'robots', 'assetsDir', 'site', 'js', 'version'].map((k) =>
    bad(`deliberately absent key "${k}"`, cfg({ [k]: k === 'minify' ? true : {} }), k, 'reject'),
  ),
  bad('key differing only in case ("SiteUrl")', { siteUrl: SITE, SiteUrl: SITE }, 'SiteUrl', 'reject'),
  badText('"__proto__" as a top-level key is an unknown key', '{"siteUrl":"https://example.com","__proto__":{"preset":"strict"}}', '__proto__'),
  ...['$schema', 'preset', 'levels', 'lang', 'srcDir', 'outDir', 'siteUrl', 'basePath', 'globalCss', 'globalJs', 'pageJs', 'redirects', 'allowExternalRedirects', 'allowExternalResources', 'rules', 'approvals'].map(
    (k) => bad(`null for ${k}`, cfg({ [k]: null }), k, 'reject'),
  ),

  // ---- $schema, preset, levels ----
  bad('$schema is a number', cfg({ $schema: 1 }), '$schema', 'reject'),
  bad('preset in another case', cfg({ preset: 'Internal-docs' }), 'preset', 'reject'),
  bad('preset is an array', cfg({ preset: ['strict'] }), 'preset', 'reject'),
  bad('levels is an array', cfg({ levels: ['strict'] }), 'levels', 'reject'),
  bad('levels value in upper case', cfg({ levels: { html: 'STRICT' } }), 'levels.html', 'reject'),
  bad('levels value is a preset name', cfg({ levels: { css: 'internal-docs' } }), 'levels.css', 'reject'),
  bad('levels value is an object', cfg({ levels: { js: { level: 'strict' } } }), 'levels.js', 'reject'),

  // ---- lang ----
  bad('lang is empty', cfg({ lang: '' }), 'lang', 'reject'),
  bad('lang is an array', cfg({ lang: ['en'] }), 'lang', 'reject'),
  bad('lang "en_US"', cfg({ lang: 'en_US' }), 'lang', 'runtime-only'),
  bad('lang with a space', cfg({ lang: 'en US' }), 'lang', 'runtime-only'),

  // ---- siteUrl ----
  bad('siteUrl with a trailing /', cfg({ siteUrl: 'https://example.com/' }), 'siteUrl', 'reject'),
  bad('siteUrl ftp:', cfg({ siteUrl: 'ftp://example.com' }), 'siteUrl', 'reject'),
  bad('siteUrl with a user', cfg({ siteUrl: 'https://user@example.com' }), 'siteUrl', 'reject'),
  bad('siteUrl with credentials', cfg({ siteUrl: 'https://user:pw@example.com' }), 'siteUrl', 'reject'),
  bad('siteUrl with a query', cfg({ siteUrl: 'https://example.com?x=1' }), 'siteUrl', 'reject'),
  bad('siteUrl with a fragment', cfg({ siteUrl: 'https://example.com#top' }), 'siteUrl', 'reject'),
  bad('siteUrl without a scheme', cfg({ siteUrl: 'example.com' }), 'siteUrl', 'reject'),
  bad('siteUrl empty', cfg({ siteUrl: '' }), 'siteUrl', 'reject'),
  bad('siteUrl with a space', cfg({ siteUrl: 'https://exa mple.com' }), 'siteUrl', 'reject'),
  bad('siteUrl with a backslash', cfg({ siteUrl: 'https://example.com\\docs' }), 'siteUrl', 'reject'),
  bad('siteUrl http with the default port', cfg({ siteUrl: 'http://example.com:80' }), 'siteUrl', 'runtime-only'),
  bad('siteUrl with an upper-case scheme', cfg({ siteUrl: 'HTTPS://example.com' }), 'siteUrl', 'runtime-only'),
  bad('siteUrl with a non-punycode host', cfg({ siteUrl: 'https://例え.jp' }), 'siteUrl', 'runtime-only'),
  bad('siteUrl that does not parse', cfg({ siteUrl: 'https://exa%mple.com' }), 'siteUrl', 'runtime-only'),

  // ---- basePath ----
  bad('basePath without a leading /', cfg({ basePath: 'docs' }), 'basePath', 'reject'),
  bad('basePath "/"', cfg({ basePath: '/' }), 'basePath', 'reject'),
  bad('basePath in upper case', cfg({ basePath: '/Docs' }), 'basePath', 'reject'),
  bad('basePath with an empty segment', cfg({ basePath: '/docs//a' }), 'basePath', 'reject'),
  bad('basePath with an underscore', cfg({ basePath: '/docs_x' }), 'basePath', 'reject'),
  bad('basePath segment starting with -', cfg({ basePath: '/-a' }), 'basePath', 'reject'),
  bad('basePath segment ending with -', cfg({ basePath: '/a-' }), 'basePath', 'reject'),
  bad('basePath with a double -', cfg({ basePath: '/a--b' }), 'basePath', 'reject'),
  bad('basePath with a query', cfg({ basePath: '/docs?x' }), 'basePath', 'reject'),
  bad('basePath is a number', cfg({ basePath: 1 }), 'basePath', 'reject'),

  // ---- srcDir ----
  bad('srcDir "./src"', cfg({ srcDir: './src' }), 'srcDir', 'reject'),
  bad('srcDir "/src"', cfg({ srcDir: '/src' }), 'srcDir', 'reject'),
  bad('srcDir "src/"', cfg({ srcDir: 'src/' }), 'srcDir', 'reject'),
  bad('srcDir with a backslash', cfg({ srcDir: 'src\\sub' }), 'srcDir', 'reject'),
  bad('srcDir empty', cfg({ srcDir: '' }), 'srcDir', 'reject'),
  bad('srcDir ".."', cfg({ srcDir: '..' }), 'srcDir', 'reject'),
  bad('srcDir "src/../src"', cfg({ srcDir: 'src/../src' }), 'srcDir', 'reject'),
  bad('srcDir that does not exist', cfg({ srcDir: 'nope' }), 'srcDir', 'runtime-only'),
  bad('srcDir naming a file', cfg({ srcDir: 'src/index.html' }), 'srcDir', 'runtime-only'),
  bad('srcDir in another case ("SRC")', cfg({ srcDir: 'SRC' }), 'srcDir', 'runtime-only'),

  // ---- outDir (SPEC-50 summary) ----
  bad('outDir ".." (the parent of the project root)', cfg({ outDir: '..' }), 'outDir', 'runtime-only'),
  bad('outDir "../.."', cfg({ outDir: '../..' }), 'outDir', 'runtime-only'),
  bad('outDir with ".." past the file-system root', cfg({ outDir: Array(64).fill('..').join('/') }), 'outDir', 'runtime-only'),
  bad('outDir equal to srcDir', cfg({ outDir: 'src' }), 'outDir', 'runtime-only'),
  bad('outDir inside srcDir', cfg({ outDir: 'src/out' }), 'outDir', 'runtime-only'),
  bad('outDir an ancestor of srcDir', cfg({ srcDir: 'site/src', outDir: 'site' }), 'outDir', 'runtime-only', { files: { 'site/src/index.html': '<!doctype html>\n' } }),
  bad('default outDir "dist" with srcDir "dist"', cfg({ srcDir: 'dist' }), 'outDir', 'runtime-only', { files: { 'dist/index.html': '<!doctype html>\n' } }),
  bad('outDir equal to srcDir via ".." ("../<root>/src")', cfg({ outDir: '../%ROOT%/src' }), 'outDir', 'runtime-only'),
  bad('outDir absolute', cfg({ outDir: '/abs' }), 'outDir', 'reject'),
  bad('outDir with a backslash', cfg({ outDir: 'a\\b' }), 'outDir', 'reject'),
  bad('outDir with ".." in the middle', cfg({ outDir: 'a/../b' }), 'outDir', 'reject'),
  bad('outDir with a trailing /', cfg({ outDir: 'dist/' }), 'outDir', 'reject'),
  bad('outDir empty', cfg({ outDir: '' }), 'outDir', 'reject'),
  bad('outDir "."', cfg({ outDir: '.' }), 'outDir', 'reject'),
  bad('outDir "./dist"', cfg({ outDir: './dist' }), 'outDir', 'reject'),
  bad('outDir "../x/.."', cfg({ outDir: '../x/..' }), 'outDir', 'reject'),
  bad('outDir is a number', cfg({ outDir: 1 }), 'outDir', 'reject'),

  // ---- globalCss / globalJs ----
  bad('globalCss duplicates', cfg({ globalCss: ['a.css', 'a.css'] }), 'globalCss', 'reject'),
  bad('globalCss not ending in .css', cfg({ globalCss: ['a.scss'] }), 'globalCss[0]', 'reject'),
  bad('globalCss naming a .js file', cfg({ globalCss: ['app.js'] }), 'globalCss[0]', 'reject'),
  bad('globalCss with a backslash', cfg({ globalCss: ['sub\\c.css'] }), 'globalCss[0]', 'reject'),
  bad('globalCss absolute', cfg({ globalCss: ['/a.css'] }), 'globalCss[0]', 'reject'),
  bad('globalCss empty string', cfg({ globalCss: [''] }), 'globalCss[0]', 'reject'),
  bad('globalCss item is a number', cfg({ globalCss: [1] }), 'globalCss[0]', 'reject'),
  bad('globalCss is a string', cfg({ globalCss: 'a.css' }), 'globalCss', 'reject'),
  bad('globalCss in an ignored directory', cfg({ globalCss: ['sub/.x/c.css'] }), 'globalCss[0]', 'reject'),
  bad('globalCss second item wrong', cfg({ globalCss: ['a.css', './b.css'] }), 'globalCss[1]', 'reject'),
  bad('globalCss in another case ("A.css")', cfg({ globalCss: ['A.css'] }), 'globalCss[0]', 'runtime-only'),
  bad('globalCss naming a directory', cfg({ globalCss: ['dir.css'] }), 'globalCss[0]', 'runtime-only', { files: { 'src/dir.css/inner.txt': 'x' } }),
  bad('globalCss relative to the project root, not srcDir', cfg({ globalCss: ['src/a.css'] }), 'globalCss[0]', 'runtime-only'),
  bad('globalJs that does not exist', cfg({ globalJs: ['missing.js'] }), 'globalJs[0]', 'runtime-only'),
  bad('globalJs naming a .css file', cfg({ globalJs: ['a.css'] }), 'globalJs[0]', 'reject'),
  bad('globalJs duplicates', cfg({ globalJs: ['app.js', 'app.js'] }), 'globalJs', 'reject'),
  bad('globalJs ignored', cfg({ globalJs: ['.hidden.js'] }), 'globalJs[0]', 'reject'),
  bad('globalJs "./app.js"', cfg({ globalJs: ['./app.js'] }), 'globalJs[0]', 'reject'),

  // ---- pageJs (form only; existence and duplicates are js/page-allow-valid) ----
  bad('pageJs with a glob *', cfg({ pageJs: ['*.html'] }), 'pageJs[0]', 'reject'),
  bad('pageJs with a glob ?', cfg({ pageJs: ['a?.html'] }), 'pageJs[0]', 'reject'),
  bad('pageJs with a glob [ ]', cfg({ pageJs: ['[a].html'] }), 'pageJs[0]', 'reject'),
  bad('pageJs with a glob { }', cfg({ pageJs: ['{a,b}.html'] }), 'pageJs[0]', 'reject'),
  bad('pageJs not ending in .html', cfg({ pageJs: ['index.htm'] }), 'pageJs[0]', 'reject'),
  bad('pageJs "./index.html"', cfg({ pageJs: ['./index.html'] }), 'pageJs[0]', 'reject'),
  bad('pageJs is a string', cfg({ pageJs: 'index.html' }), 'pageJs', 'reject'),

  // ---- redirects ----
  bad('redirects is an array', cfg({ redirects: [] }), 'redirects', 'reject'),
  bad('redirects value is a number', cfg({ redirects: { '/old/': 1 } }), 'redirects', 'reject'),
  bad('redirects key without a trailing /', cfg({ redirects: { '/old': '/new/' } }), 'redirects', 'reject'),
  bad('redirects key without a leading /', cfg({ redirects: { 'old/': '/new/' } }), 'redirects', 'reject'),
  bad('redirects key in upper case', cfg({ redirects: { '/Old/': '/new/' } }), 'redirects', 'reject'),
  bad('redirects key with percent-encoding', cfg({ redirects: { '/a%20b/': '/new/' } }), 'redirects', 'reject'),
  bad('redirects key with a fragment', cfg({ redirects: { '/a/#x': '/new/' } }), 'redirects', 'reject'),
  bad('redirects key with ".."', cfg({ redirects: { '/a/../': '/new/' } }), 'redirects', 'reject'),
  bad('redirects value without a trailing /', cfg({ redirects: { '/old/': '/new' } }), 'redirects', 'reject'),
  bad('redirects value without a leading /', cfg({ redirects: { '/old/': 'new/' } }), 'redirects', 'reject'),
  bad('redirects value "/a//b/"', cfg({ redirects: { '/old/': '/a//b/' } }), 'redirects', 'reject'),
  bad('redirects value with a query', cfg({ redirects: { '/old/': '/new/?x' } }), 'redirects', 'reject'),
  bad('external redirect without allowExternalRedirects', cfg({ redirects: { '/old/': 'https://x.org/a' } }), 'redirects', 'reject'),
  bad('upper-case external redirect without allowExternalRedirects', cfg({ redirects: { '/old/': 'HTTPS://x.org/a' } }), 'redirects', 'reject'),
  bad('external redirect with allowExternalRedirects false', cfg({ allowExternalRedirects: false, redirects: { '/old/': 'https://x.org/a' } }), 'redirects', 'reject'),
  bad('external redirect with a wrong-typed allowExternalRedirects', cfg({ allowExternalRedirects: 'true', redirects: { '/old/': 'https://x.org/a' } }), 'allowExternalRedirects', 'reject'),
  ...(
    [
      ['http: value', 'http://example.org/', 'reject'],
      ['"http://x.org/" value', 'http://x.org/', 'reject'],
      ['garbage value', 'garbage', 'reject'],
      ['"/a//b/" value', '/a//b/', 'reject'],
      ['"https:/" (one slash) value', 'https:/example.com/a', 'reject'],
      ['"https:" without slashes value', 'https:example.com/a', 'reject'],
      ['"https:x.org" value', 'https:x.org', 'reject'],
      ['scheme-relative "//x.org/" value', '//x.org/', 'reject'],
      ['"mailto:a@b" value', 'mailto:a@b', 'reject'],
      ['"ftp://x.org/" value', 'ftp://x.org/', 'reject'],
      ['backslash value', 'https:\\\\example.com/a', 'reject'],
      ['value with surrounding spaces', '  https://example.com/a  ', 'reject'],
      ['value with a leading TAB', '\thttps://example.com/a', 'reject'],
      // C1-9 (SPEC-11): "no credentials" is expressible, so the Schema rejects these too.
      ['value with a user', 'https://user@example.org/', 'reject'],
      ['value with credentials', 'https://user:pw@example.org/', 'reject'],
      ['value "https://u:p@x.org/"', 'https://u:p@x.org/', 'reject'],
      ['value with credentials and an upper-case scheme', 'HTTPS://u:p@x.org/', 'reject'],
      ['value with only a password "https://:p@x.org/"', 'https://:p@x.org/', 'reject'],
      ['value with a user and an empty password "https://u:@x.org/"', 'https://u:@x.org/', 'reject'],
      ['value with two "@" in the authority', 'https://a@b@x.org/', 'reject'],
      ['value "https://" with no host', 'https://', 'runtime-only'],
      ['value "https://exa%mple.com/" that does not parse', 'https://exa%mple.com/', 'runtime-only'],
    ] as const
  ).map(([name, value, schema]) =>
    bad(`external redirect with permission: ${name}`, cfg({ allowExternalRedirects: true, redirects: { '/old/': value } }), 'redirects', schema),
  ),

  // ---- allowExternalRedirects / allowExternalResources ----
  bad('allowExternalRedirects is a string', cfg({ allowExternalRedirects: 'true' }), 'allowExternalRedirects', 'reject'),
  bad('allowExternalRedirects is a number', cfg({ allowExternalRedirects: 1 }), 'allowExternalRedirects', 'reject'),
  bad('allowExternalResources http:', cfg({ allowExternalResources: ['http://cdn.example.com'] }), 'allowExternalResources[0]', 'reject'),
  bad('allowExternalResources with a trailing /', cfg({ allowExternalResources: ['https://cdn.example.com/'] }), 'allowExternalResources[0]', 'reject'),
  bad('allowExternalResources with a path', cfg({ allowExternalResources: ['https://cdn.example.com/x'] }), 'allowExternalResources[0]', 'reject'),
  bad('allowExternalResources duplicates', cfg({ allowExternalResources: ['https://cdn.example.com', 'https://cdn.example.com'] }), 'allowExternalResources', 'reject'),
  bad('allowExternalResources upper-case host', cfg({ allowExternalResources: ['https://CDN.example.com'] }), 'allowExternalResources[0]', 'runtime-only'),
  bad('allowExternalResources default port', cfg({ allowExternalResources: ['https://cdn.example.com:443'] }), 'allowExternalResources[0]', 'runtime-only'),
  bad('allowExternalResources is a string', cfg({ allowExternalResources: 'https://cdn.example.com' }), 'allowExternalResources', 'reject'),
  bad('allowExternalResources item is a number', cfg({ allowExternalResources: [1] }), 'allowExternalResources[0]', 'reject'),

  // ---- rules (U1 checks only string-or-object values) ----
  bad('rules is an array', cfg({ rules: [] }), 'rules', 'reject'),
  bad('rules is a string', cfg({ rules: 'off' }), 'rules', 'reject'),
  bad('rules value null', cfg({ rules: { 'css/no-important': null } }), 'rules', 'reject'),
  bad('rules value array', cfg({ rules: { 'css/no-important': ['off'] } }), 'rules', 'reject'),
  bad('rules value boolean', cfg({ rules: { 'css/no-important': true } }), 'rules', 'reject'),

  // ---- approvals ----
  bad('approvals is an object', cfg({ approvals: {} }), 'approvals', 'reject'),
  bad('approvals item is a number', cfg({ approvals: [1] }), 'approvals[0]', 'reject'),
  bad('approvals item is null', cfg({ approvals: [null] }), 'approvals[0]', 'reject'),
  bad('approvals item with an extra key', cfg({ approvals: [{ ...APPROVAL, note: 'x' }] }), 'approvals[0]', 'reject'),
  bad('approvals item without hash', cfg({ approvals: [{ file: APPROVAL.file, rule: APPROVAL.rule, reason: APPROVAL.reason }] }), 'approvals[0]', 'reject'),
  bad('approvals file "./src/index.html"', cfg({ approvals: [{ ...APPROVAL, file: './src/index.html' }] }), 'approvals[0]', 'reject'),
  bad('approvals file absolute', cfg({ approvals: [{ ...APPROVAL, file: '/src/index.html' }] }), 'approvals[0]', 'reject'),
  bad('approvals file with a backslash', cfg({ approvals: [{ ...APPROVAL, file: 'src\\index.html' }] }), 'approvals[0]', 'reject'),
  bad('approvals rule is a number', cfg({ approvals: [{ ...APPROVAL, rule: 1 }] }), 'approvals[0]', 'reject'),
  bad('approvals reason empty', cfg({ approvals: [{ ...APPROVAL, reason: '' }] }), 'approvals[0]', 'reject'),
  bad('approvals reason of tabs and newlines', cfg({ approvals: [{ ...APPROVAL, reason: ' \t\n\r ' }] }), 'approvals[0]', 'reject'),
  bad('approvals reason of Unicode spaces', cfg({ approvals: [{ ...APPROVAL, reason: '\u00a0\u3000\u2003' }] }), 'approvals[0]', 'reject'),
  bad('approvals hash too short', cfg({ approvals: [{ ...APPROVAL, hash: 'sha256:abc' }] }), 'approvals[0]', 'reject'),
  bad('approvals hash 65 digits', cfg({ approvals: [{ ...APPROVAL, hash: HASH + '0' }] }), 'approvals[0]', 'reject'),
  bad('approvals hash with another algorithm', cfg({ approvals: [{ ...APPROVAL, hash: 'sha1:' + '0'.repeat(64) }] }), 'approvals[0]', 'reject'),
  bad('approvals hash without prefix', cfg({ approvals: [{ ...APPROVAL, hash: '0'.repeat(64) }] }), 'approvals[0]', 'reject'),
  bad('approvals hash with an upper-case prefix', cfg({ approvals: [{ ...APPROVAL, hash: 'SHA256:' + '0'.repeat(64) }] }), 'approvals[0]', 'reject'),
  bad('approvals hash with a trailing newline', cfg({ approvals: [{ ...APPROVAL, hash: HASH + '\n' }] }), 'approvals[0]', 'reject'),
  bad('identical approvals not adjacent', cfg({ approvals: [APPROVAL, { ...APPROVAL, reason: 'other' }, { ...APPROVAL }] }), 'approvals', 'reject'),

  // ---- JSONC syntax and duplicate keys (runtime-only: JSON values cannot hold them) ----
  badText('empty file', ''),
  badText('only a comment', '// nothing here\n'),
  badText('top level is an array', '[]'),
  badText('top level is a string', '"https://example.com"'),
  badText('top level is null', 'null'),
  badText('content after the top-level value', '{"siteUrl":"https://example.com"} {}'),
  badText('single-quoted string', "{'siteUrl': 'https://example.com'}"),
  badText('unterminated block comment', '{"siteUrl":"https://example.com"} /* open'),
  badText('unterminated string', '{"siteUrl":"https://example.com}'),
  badText('leading comma', '{, "siteUrl":"https://example.com"}'),
  badText('doubled comma', '{"siteUrl":"https://example.com",, "preset":"strict"}'),
  badText('missing colon', '{"siteUrl" "https://example.com"}'),
  badText('missing value', '{"siteUrl": }'),
  badText('missing comma between members', '{"siteUrl":"https://example.com" "preset":"strict"}'),
  badText('unquoted key', '{siteUrl: "https://example.com"}'),
  badText('NaN literal', '{"siteUrl":"https://example.com","rules":{"x":NaN}}'),
  badText('invalid escape in a string', '{"siteUrl":"https://example.com","lang":"\\x41"}'),
  badText('unclosed object', '{"siteUrl":"https://example.com"'),
  badText('trailing comma in an array followed by another comma', '{"siteUrl":"https://example.com","globalCss":["a.css",,]}'),
  badText('duplicate key in levels', '{"siteUrl":"https://example.com","levels":{"css":"strict","css":"relaxed"}}', 'levels'),
  badText('duplicate key in redirects', '{"siteUrl":"https://example.com","redirects":{"/a/":"/","/a/":"/b/"}}', 'redirects'),
  badText('duplicate key in a rules value', '{"siteUrl":"https://example.com","rules":{"css/no-important":{"level":"strict","level":"relaxed"}}}', 'rules'),
  badText('duplicate key in a nested tuning object', '{"siteUrl":"https://example.com","rules":{"files/max-size":{"max":{"html":1,"html":2}}}}', 'rules'),
  badText(
    'duplicate key in an approval element',
    `{"siteUrl":"https://example.com","approvals":[{"file":"src/index.html","rule":"css/no-important","reason":"x","reason":"y","hash":"${HASH}"}]}`,
    'approvals[0]',
  ),
  badText('duplicate key spelled with an escape ("a" and "\\u0061")', '{"siteUrl":"https://example.com","rules":{"a":"off","\\u0061":"off"}}', 'rules'),
  badText('duplicate top-level key separated by comments', '{"siteUrl":"https://example.com", /* c */ // d\n "siteUrl":"https://example.com"}', 'siteUrl'),

  // ---- deep nesting is classified like shallow input (C1-2) ----
  badText('lang as an array nested 2,000 deep', `{"siteUrl":"https://example.com","lang":${deepArrayText(2000)}}`, 'lang'),
  badText('lang as an array nested 10,000 deep', `{"siteUrl":"https://example.com","lang":${deepArrayText(10000)}}`, 'lang'),
  badText('unknown key holding an object nested 10,000 deep', `{"siteUrl":"https://example.com","deep":${deepObjectText(10000)}}`, 'deep'),
  badText('unclosed array nested 10,000 deep', `{"siteUrl":"https://example.com","lang":${'['.repeat(10000)}`),
];

export const VALID_COMMENTED_TEXT = `// Kumito config with comments and trailing commas (TEST-4).
{
  /* the canonical origin */
  "siteUrl": "https://example.com", // line comment after a value
  "preset": "public-docs",
  "levels": {
    "css": "strict",
    "seo": "standard", // trailing comma follows
  },
  "globalCss": [
    "a.css",
    "sub/c.css", /* trailing comma */
  ],
  "globalJs": ["app.js",],
  "rules": {
    "css/no-important": "off",
    "css/selector-max-specificity": { "max": "0,3,0", },
  },
}
`;

export const VALID_CASES: ValidCase[] = [
  good('minimal config', { siteUrl: SITE }),
  { name: 'comments and trailing commas', text: VALID_COMMENTED_TEXT },
  good('every key with valid values', {
    $schema: './node_modules/kumito/schema/kumito.config.schema.json',
    preset: 'public-docs',
    levels: { html: 'strict', a11y: 'standard', seo: 'relaxed', css: 'standard', js: 'strict', files: 'relaxed', site: 'standard' },
    lang: 'ja-JP',
    srcDir: 'src',
    outDir: 'dist',
    siteUrl: SITE,
    basePath: '/docs',
    globalCss: ['b.css', 'a.css', 'sub/c.css'],
    globalJs: ['app.js'],
    pageJs: ['index.html', 'missing.html', 'index.html'],
    redirects: { '/old/': '/new/', '/a/b/': '/' },
    allowExternalRedirects: false,
    allowExternalResources: ['https://cdn.example.com', 'https://img.example.com:8443'],
    rules: {
      'css/no-important': 'off',
      'html/max-depth': 'strict',
      'css/selector-max-specificity': { max: '0,3,0' },
      'files/max-size': { level: 'relaxed', max: { html: 1048576 } },
    },
    approvals: [APPROVAL, { ...APPROVAL, reason: ' inner spaces ' }],
  }),
  ...['internal-docs', 'public-docs', 'relaxed', 'strict'].map((preset) => good(`preset ${preset}`, { siteUrl: SITE, preset })),
  good('siteUrl http://localhost:8080', { siteUrl: 'http://localhost:8080' }),
  good('siteUrl http://[::1]:3000', { siteUrl: 'http://[::1]:3000' }),
  good('siteUrl https://xn--r8jz45g.jp', { siteUrl: 'https://xn--r8jz45g.jp' }),
  good('siteUrl http://example.com', { siteUrl: 'http://example.com' }),
  good('siteUrl with a non-default port', { siteUrl: 'https://example.com:8443' }),
  good('basePath ""', { siteUrl: SITE, basePath: '' }),
  good('basePath with several segments', { siteUrl: SITE, basePath: '/docs/v-2/a1' }),
  good('outDir "../sibling-out"', { siteUrl: SITE, outDir: '../sibling-out' }),
  good('outDir nested under the project root', { siteUrl: SITE, outDir: 'build/site' }),
  good('outDir named like srcDir with a suffix ("src-out")', { siteUrl: SITE, outDir: 'src-out' }),
  good('srcDir nested', { siteUrl: SITE, srcDir: 'site/src', outDir: 'out' }, { 'site/src/index.html': '<!doctype html>\n' }),
  good('srcDir nested with outDir as its sibling', { siteUrl: SITE, srcDir: 'site/src', outDir: 'site/out' }, { 'site/src/index.html': '<!doctype html>\n' }),
  good('lang en', { siteUrl: SITE, lang: 'en' }),
  good('lang en-us (kept as written)', { siteUrl: SITE, lang: 'en-us' }),
  good('lang zh-Hant-TW', { siteUrl: SITE, lang: 'zh-Hant-TW' }),
  good('pageJs: missing and duplicated paths are not U1 errors', { siteUrl: SITE, pageJs: ['nope/x.html', 'nope/x.html'] }),
  good('external redirect "https://x.org/a" with permission', { siteUrl: SITE, allowExternalRedirects: true, redirects: { '/old/': 'https://x.org/a' } }),
  good('external redirect with an upper-case scheme "HTTPS://x.org/a" with permission (OQ-9)', { siteUrl: SITE, allowExternalRedirects: true, redirects: { '/old/': 'HTTPS://x.org/a' } }),
  good('external redirect with a mixed-case scheme "hTtPs://x.org/" with permission (OQ-9)', { siteUrl: SITE, allowExternalRedirects: true, redirects: { '/old/': 'hTtPs://x.org/' } }),
  good('external redirect with permission', { siteUrl: SITE, allowExternalRedirects: true, redirects: { '/old/': 'https://example.org/a?b=1#c', '/x/': '/' } }),
  {
    name: 'external redirect with permission written after redirects',
    text: '{"siteUrl":"https://example.com","redirects":{"/old/":"https://example.org/"},"allowExternalRedirects":true}',
    value: { siteUrl: SITE, redirects: { '/old/': 'https://example.org/' }, allowExternalRedirects: true },
  },
  good('permission true with only in-site values', { siteUrl: SITE, allowExternalRedirects: true, redirects: { '/old/': '/new/' } }),
  good('redirect key with digits and dashes', { siteUrl: SITE, redirects: { '/2024/old-post-1/': '/posts/new-1/' } }),
  good('rules with string and object values', { siteUrl: SITE, rules: { 'css/no-important': 'off', 'html/max-depth': { level: 'strict' } } }),
  good('approvals empty', { siteUrl: SITE, approvals: [] }),
  good('approvals that differ in one field only', { siteUrl: SITE, approvals: [APPROVAL, { ...APPROVAL, hash: 'sha256:' + 'f'.repeat(64) }] }),
  good('$schema with any string', { $schema: 'not validated at all', siteUrl: SITE }),
  good('globalCss in the ignored-looking but valid name "x.y.css"', { siteUrl: SITE, globalCss: ['x.y.css'] }, { 'src/x.y.css': 'a{}\n' }),
  good('empty arrays and objects', { siteUrl: SITE, levels: {}, globalCss: [], globalJs: [], pageJs: [], redirects: {}, allowExternalResources: [], rules: {} }),
];

/**
 * A scratch copy of config-base holding the case's config text and extra files.
 * `%ROOT%` in the text stands for the basename of the project directory.
 */
export function writeCaseProject(t: Pick<TestContext, 'after'>, c: { text: string; files?: Record<string, string> }): string {
  const dir = copyFixture(t, 'config-base');
  if (c.files !== undefined) writeTree(dir, c.files);
  writeFileSync(join(dir, 'kumito.config.jsonc'), c.text.replaceAll('%ROOT%', basename(dir)));
  return dir;
}
