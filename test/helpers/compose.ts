/*
 * Shared helpers of the U3 composition and output tests (issue #5, REQ-020).
 *
 * - `runFixture` / `runAt` / `runTree` run the real chain loadConfig -> resolveSite ->
 *   emitSite on a project (an on-disk fixture or a scratch tree) and keep every stage's
 *   result, so a test asserts on the U3 diagnostics, the composed pages and the exact
 *   output bytes.
 * - `at` / `spanOf` compute expected source positions independently of the production
 *   code (1-based lines, code-point columns, only LF ends a line, end = after the last
 *   character), so a wrong anchor fails instead of agreeing with itself.
 * - `runExample` turns one catalog example into a scratch project (plan, compose-catalog).
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { composeSite, type ComposeResult } from '../../src/compose/index.ts';
import { loadConfig } from '../../src/config/load.ts';
import { emitSite, type EmitResult, type HeadArgs } from '../../src/emit/index.ts';
import { resolveSite } from '../../src/site/index.ts';
import type { Diagnostic, EffectiveConfig, Level, Location, Position, SiteModel } from '../../src/types.ts';
import { summarize } from './assert.ts';
import { FIXTURES, REPO, scratchProject, type Context } from './layout.ts';

export const SITE_URL = 'https://example.com';

/** The head arguments of a default project: every rule on, html/form-action without origins. */
export const DEFAULT_HEAD: HeadArgs = {
  allowOrigins: [],
  externalResourceOff: false,
  formActionOff: false,
  noNetworkOff: false,
};

/** The 14 rule IDs detected in Issue #5. */
export const U3_RULES = [
  'core/slot-count',
  'core/include-missing',
  'core/include-syntax',
  'core/include-cycle',
  'core/page-document',
  'core/head-position',
  'core/forbidden-meta',
  'core/duplicate-meta',
  'core/missing-title',
  'core/duplicate-title',
  'core/title-template',
  'html/no-manual-generated-head',
  'site/redirect-valid',
  'site/redirect-chain',
] as const;

/** The catalog stage of each U3 rule (check stage F = source, P = composed, S = site). */
export const STAGE: Record<string, string> = {
  'core/slot-count': 'source',
  'core/include-missing': 'composed',
  'core/include-syntax': 'source',
  'core/include-cycle': 'composed',
  'core/page-document': 'source',
  'core/head-position': 'source',
  'core/forbidden-meta': 'source',
  'core/duplicate-meta': 'source',
  'core/missing-title': 'source',
  'core/duplicate-title': 'source',
  'core/title-template': 'source',
  'html/no-manual-generated-head': 'source',
  'site/redirect-valid': 'site',
  'site/redirect-chain': 'site',
};

export type Run = {
  root: string;
  config: EffectiveConfig;
  configName: string;
  site: SiteModel;
  siteDiagnostics: Diagnostic[];
  result: EmitResult;
};

/** loadConfig (must be ok) -> resolveSite -> emitSite on the project at `root`. */
export async function runAt(root: string, head: HeadArgs = DEFAULT_HEAD): Promise<Run> {
  const loaded = loadConfig(undefined, root);
  if (loaded.kind !== 'ok') assert.fail(`config of ${root} must load: ${summarize(loaded)}`);
  const resolved = await resolveSite(loaded.config, loaded.configFile.name);
  const result = emitSite(loaded.config, loaded.configFile.name, resolved.site, head);
  return { root, config: loaded.config, configName: loaded.configFile.name, site: resolved.site, siteDiagnostics: resolved.diagnostics, result };
}

/** Runs the on-disk fixture `test/fixtures/<name>/` (read only, never copied). */
export function runFixture(name: string, head: HeadArgs = DEFAULT_HEAD): Promise<Run> {
  return runAt(join(FIXTURES, name), head);
}

/** Loads and resolves a project, then runs composeSite only. */
export async function composeAt(root: string): Promise<{ config: EffectiveConfig; site: SiteModel; result: ComposeResult }> {
  const loaded = loadConfig(undefined, root);
  if (loaded.kind !== 'ok') assert.fail(`config of ${root} must load: ${summarize(loaded)}`);
  const resolved = await resolveSite(loaded.config, loaded.configFile.name);
  return { config: loaded.config, site: resolved.site, result: composeSite(loaded.config, loaded.configFile.name, resolved.site) };
}

export type Tree = Record<string, string | Uint8Array>;

/** A valid root layout: doctype, a head with `<title>%s</title>`, one slot in the body. */
export const ROOT_LAYOUT = '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n';

/**
 * Writes a scratch project: `kumito.config.jsonc` = { siteUrl, ...config } and `src/<path>`
 * for each entry of `files`. Unless `files` has one, `layout.html` is ROOT_LAYOUT.
 */
export function treeProject(t: Context, files: Tree, config: Record<string, unknown> = {}): string {
  const tree: Tree = { 'kumito.config.jsonc': JSON.stringify({ siteUrl: SITE_URL, ...config }, null, 2) + '\n' };
  if (!('layout.html' in files)) tree['src/layout.html'] = ROOT_LAYOUT;
  for (const [path, content] of Object.entries(files)) tree[`src/${path}`] = content;
  return scratchProject(t, tree);
}

/** treeProject + runAt. */
export function runTree(t: Context, files: Tree, config: Record<string, unknown> = {}, head: HeadArgs = DEFAULT_HEAD): Promise<Run> {
  return runAt(treeProject(t, files, config), head);
}

/** treeProject + composeAt. */
export function composeTree(t: Context, files: Tree, config: Record<string, unknown> = {}): ReturnType<typeof composeAt> {
  return composeAt(treeProject(t, files, config));
}

/** The diagnostics of rule `id`, in order. */
export function ofRule(diags: Diagnostic[], id: string): Diagnostic[] {
  return diags.filter((d) => d.ruleId === id);
}

/** The output paths, in order. */
export function outPaths(run: Run): string[] {
  return run.result.files.map((f) => f.path);
}

/** The bytes of output file `path`; fails when it is missing or present twice. */
export function fileBytes(run: Run, path: string): Uint8Array {
  const found = run.result.files.filter((f) => f.path === path);
  if (found.length !== 1) assert.fail(`expected exactly one output file ${path}, got ${found.length}; files: ${summarize(outPaths(run))}; diagnostics: ${summarize(run.result.diagnostics)}`);
  return (found[0] as { bytes: Uint8Array }).bytes;
}

/** The UTF-8 text of output file `path` (fatal decoding). */
export function fileText(run: Run, path: string): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(fileBytes(run, path));
}

/** The single output path matching `re`. */
export function hashedPath(run: Run, re: RegExp): string {
  const found = outPaths(run).filter((p) => re.test(p));
  if (found.length !== 1) assert.fail(`expected exactly one output path matching ${re}, got ${summarize(found)} of ${summarize(outPaths(run))}`);
  return found[0] as string;
}

/** First 16 lowercase hex digits of SHA-256 over `content` (UTF-8 for strings). */
export function hash16(content: string | Uint8Array): string {
  return createHash('sha256').update(content).digest('hex').slice(0, 16);
}

/** The `<head>…</head>` of an HTML string (inclusive), or fails. */
export function headOf(html: string): string {
  const start = html.indexOf('<head>');
  const end = html.indexOf('</head>');
  if (start < 0 || end < 0) assert.fail(`no head in ${summarize(html)}`);
  return html.slice(start, end + '</head>'.length);
}

/** The position of UTF-16 `offset` in `text` (1-based line, code-point column, LF only). */
export function positionAt(text: string, offset: number): Position {
  const before = text.slice(0, offset);
  const lineStart = before.lastIndexOf('\n') + 1;
  return { line: before.split('\n').length, column: [...before.slice(lineStart)].length + 1 };
}

/** Start and end positions of the `nth` (0-based) occurrence of `needle` in `text`. */
export function spanOf(text: string, needle: string, nth = 0): { start: Position; end: Position } {
  let offset = -1;
  for (let i = 0; i <= nth; i += 1) {
    offset = text.indexOf(needle, offset + 1);
    if (offset < 0) assert.fail(`occurrence ${nth} of ${summarize(needle)} not found in ${summarize(text)}`);
  }
  return { start: positionAt(text, offset), end: positionAt(text, offset + needle.length) };
}

/** Location `{ file: 'src/' + path, ...spanOf(text, needle, nth) }`. */
export function at(path: string, text: string, needle: string, nth = 0): Location {
  return { file: `src/${path}`, ...spanOf(text, needle, nth) };
}

/** Location of srcDir-relative `path` read from an on-disk project root. */
export function atFile(root: string, path: string, needle: string, nth = 0): Location {
  return at(path, readFileSync(join(root, 'src', ...path.split('/')), 'utf8'), needle, nth);
}

/** The whole-file anchor `{ file: 'src/' + path, 1:1-1:1 }`. */
export function wholeFile(path: string): Location {
  return { file: `src/${path}`, start: { line: 1, column: 1 }, end: { line: 1, column: 1 } };
}

/** Asserts the shape every U3 rule diagnostic has (catalog stage, error, one-line text). */
export function assertU3Shape(d: Diagnostic, context: string): void {
  if (!(U3_RULES as readonly string[]).includes(d.ruleId)) assert.fail(`${context}: not a U3 rule: ${summarize(d)}`);
  assert.equal(d.severity, 'error', `${context}: severity of ${summarize(d)}`);
  assert.equal(d.stage, STAGE[d.ruleId], `${context}: stage of ${summarize(d)}`);
  if (typeof d.message !== 'string' || d.message === '' || /[\r\n\u2028\u2029]/.test(d.message)) assert.fail(`${context}: message must be one non-empty line: ${summarize(d)}`);
  if (d.fix !== null) {
    if (typeof d.fix !== 'string' || /[\r\n]/.test(d.fix)) assert.fail(`${context}: fix must be null or one line: ${summarize(d)}`);
    if (/kumito-disable|\boff\b/i.test(d.fix)) assert.fail(`${context}: fix must not advise turning the rule off or a disable comment: ${summarize(d)}`);
  }
  assert.equal(d.approval, undefined, `${context}: no approval expected`);
  for (const l of d.locations) {
    assert.equal(typeof l.file, 'string');
    assert.ok(l.start.line >= 1 && l.start.column >= 1 && l.end.line >= 1 && l.end.column >= 1, `${context}: positions are 1-based: ${summarize(l)}`);
  }
}

/** Asserts a `kumito/internal` runtime fault. */
export function assertInternal(d: Diagnostic | undefined, context: string): void {
  if (d === undefined || d.ruleId !== 'kumito/internal' || d.severity !== 'error' || d.stage !== 'runtime' || d.locations.length !== 0 || d.actual !== null || d.expected !== null) {
    assert.fail(`${context}: expected a kumito/internal runtime fault, got ${summarize(d)}`);
  }
}

// ---------------------------------------------------------------- catalog examples

export type CatalogExample = {
  level: Level;
  file: string;
  input: string;
  files?: Record<string, string>;
  config?: Record<string, unknown>;
  valid: boolean;
  count?: number;
  note?: string;
};

type CatalogRule = { id: string; axis: string | null; levels: Record<Level, object | null>; examples: CatalogExample[] };

function catalogRules(): CatalogRule[] {
  return ['html', 'other'].flatMap((name) => (JSON.parse(readFileSync(join(REPO, 'catalog', `${name}.json`), 'utf8')) as { rules: CatalogRule[] }).rules);
}

/** The catalog row of `ruleId`. */
export function catalogRule(ruleId: string): CatalogRule {
  const rule = catalogRules().find((r) => r.id === ruleId);
  if (rule === undefined) assert.fail(`rule ${ruleId} is not in catalog/html.json or catalog/other.json`);
  return rule;
}

/** The catalog default of `ruleId` at `level` (`null` = off at that level). */
export function catalogLevel(ruleId: string, level: Level): object | null {
  return catalogRule(ruleId).levels[level];
}

/**
 * Drops the diagnostics whose rule is off (catalog level null) at the axis level
 * configured in `config.levels` (standard when absent). This is the level filter #6/U5
 * apply after U3 detection (OQ-9).
 */
export function applyCatalogLevels(diags: Diagnostic[], config: EffectiveConfig): Diagnostic[] {
  return diags.filter((d) => {
    if (!(U3_RULES as readonly string[]).includes(d.ruleId)) return true;
    const rule = catalogRule(d.ruleId);
    const level: Level = rule.axis === null ? 'standard' : (config.levels[rule.axis as keyof EffectiveConfig['levels']] ?? 'standard');
    return rule.levels[level] !== null;
  });
}

const AXES = ['html', 'a11y', 'seo', 'css', 'js', 'files', 'site'];

/** A scratch project for one catalog example (plan, test/compose-catalog.test.ts). */
export function exampleProject(t: Context, example: CatalogExample): string {
  const levels = Object.fromEntries(AXES.map((a) => [a, example.level]));
  const files: Tree = { [example.file]: example.input, ...(example.files ?? {}) };
  if (!('index.html' in files)) files['index.html'] = '<title>Home</title>\n<p>Home</p>\n';
  return treeProject(t, files, { levels, ...(example.config ?? {}) });
}

/** Runs one catalog example and returns the emit result plus its config. */
export async function runExample(t: Context, example: CatalogExample): Promise<Run> {
  return runAt(exampleProject(t, example));
}
