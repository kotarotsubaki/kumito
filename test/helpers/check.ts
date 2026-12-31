/*
 * Shared helpers of the U4a check foundation tests (issue #6).
 *
 * - `project` copies test/fixtures/check-base into a scratch directory and overlays the
 *   test's files and config keys; `run` executes the real chain loadConfig ->
 *   validate -> resolveSite -> composeSite -> runChecks on it.
 * - The detectors here are test-only stand-ins for the rules of #7 to #10. They go
 *   through the real buildRegistry, so the foundation logic is exercised for real.
 */

import assert from 'node:assert/strict';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseJs } from 'acorn';
import { parse as parseJsonc } from 'jsonc-parser';
import postcss from 'postcss';
import { locateComposed, type CheckContext, type Detector, type Finding } from '../../src/check/detector.ts';
import { runChecks } from '../../src/check/index.ts';
import { buildRegistry, type Catalog, type CatalogRule, type Category, type Registry } from '../../src/check/registry.ts';
import { validate } from '../../src/check/resolve.ts';
import type { RunChecksInput } from '../../src/check/engine.ts';
import { composeSite } from '../../src/compose/index.ts';
import { sortDiagnostics } from '../../src/config/diagnostics.ts';
import { loadConfig } from '../../src/config/load.ts';
import { positionsOf } from '../../src/config/position.ts';
import { resolveSite } from '../../src/site/index.ts';
import type { Axis, Diagnostic, EffectiveConfig, Location, SourceFile, SourceKind } from '../../src/types.ts';
import { summarize } from './assert.ts';
import { FIXTURES, REPO, scratch, writeTree, type Context } from './layout.ts';

export const CATEGORIES: readonly Category[] = ['html', 'css', 'js', 'files', 'other'];
export const AXES: readonly Axis[] = ['html', 'a11y', 'seo', 'css', 'js', 'files', 'site'];
export const HTML_KINDS: SourceKind[] = ['page', 'error-page', 'layout', 'part'];

export type RawRule = CatalogRule & { category: Category };

/** A fresh parse of the five category files. */
export function readCatalog(): Record<Category, Catalog> {
  return Object.fromEntries(
    CATEGORIES.map((c) => [c, JSON.parse(readFileSync(join(REPO, 'catalog', `${c}.json`), 'utf8'))]),
  ) as Record<Category, Catalog>;
}

/** Every catalog rule with its category. Read only. */
export const RULES: RawRule[] = CATEGORIES.flatMap((category) => readCatalog()[category].rules.map((r) => ({ ...r, category })));

export function rawRule(id: string): RawRule {
  const found = RULES.find((r) => r.id === id);
  if (found === undefined) assert.fail(`no catalog rule ${id}`);
  return found;
}

/** The rules/<axis>/ directory a detector of `id` belongs to (by catalog category). */
export function directoryOf(id: string): Axis {
  const found = rawRule(id);
  if (found.category === 'other') return 'site';
  if (found.category === 'html') return found.axis ?? 'html';
  return found.category;
}

export function emptyAxes(): Record<Axis, Detector[]> {
  return { html: [], a11y: [], seo: [], css: [], js: [], files: [], site: [] };
}

/** A real registry holding only `detectors`, each in its own directory. */
export function registryOf(detectors: Detector[] = []): Registry {
  const axes = emptyAxes();
  for (const d of detectors) axes[directoryOf(d.id)].push(d);
  return buildRegistry(readCatalog(), axes);
}

/** srcDir-relative path -> content; null deletes a base file. */
export type Files = Record<string, string | Uint8Array | null>;

export function project(t: Context, files: Files = {}, config: Record<string, unknown> = {}): string {
  const root = scratch(t, 'kumito-check-');
  const base = join(FIXTURES, 'check-base');
  const merged = { ...(parseJsonc(readFileSync(join(base, 'kumito.config.jsonc'), 'utf8')) as Record<string, unknown>), ...config };
  const src = join(root, ...(typeof merged.srcDir === 'string' ? merged.srcDir : 'src').split('/'));
  cpSync(join(base, 'src'), src, { recursive: true });
  writeFileSync(join(root, 'kumito.config.jsonc'), JSON.stringify(merged, null, 2) + '\n');
  for (const [path, content] of Object.entries(files)) {
    if (content === null) rmSync(join(src, ...path.split('/')), { recursive: true, force: true });
    else writeTree(src, { [path]: content });
  }
  return root;
}

/** loadConfig (must be ok) -> resolveSite -> composeSite. */
export async function inputOf(root: string): Promise<RunChecksInput> {
  const loaded = loadConfig(undefined, root);
  if (loaded.kind !== 'ok') assert.fail(`the config must load: ${summarize(loaded)}`);
  const resolved = await resolveSite(loaded.config, loaded.configFile.name);
  const compose = composeSite(loaded.config, loaded.configFile.name, resolved.site);
  return { config: loaded.config, site: resolved.site, compose, siteDiagnostics: resolved.diagnostics };
}

/** The whole check of the project at `root` with a registry of `detectors`, sorted. */
export async function runAt(root: string, detectors: Detector[] = []): Promise<Diagnostic[]> {
  const registry = registryOf(detectors);
  const input = await inputOf(root);
  assert.deepEqual(validate({ registry }, input.config), [], 'runChecks precondition: the config is valid');
  return sortDiagnostics(await runChecks(input, { registry }));
}

export function run(
  t: Context,
  options: { files?: Files; config?: Record<string, unknown>; detectors?: Detector[] } = {},
): Promise<Diagnostic[]> {
  return runAt(project(t, options.files, options.config), options.detectors);
}

export function ofRule(diagnostics: Diagnostic[], id: string): Diagnostic[] {
  return diagnostics.filter((d) => d.ruleId === id);
}

/** `ruleId @ primary file`, sorted, for whole-result assertions. */
export function table(diagnostics: Diagnostic[]): string[] {
  return diagnostics.map((d) => `${d.ruleId} @ ${d.locations[0]?.file ?? '-'}`).sort();
}

/** The sorted rule IDs whose primary location is in `file`. */
export function idsIn(diagnostics: Diagnostic[], file: string): string[] {
  return diagnostics.filter((d) => d.locations[0]?.file === file).map((d) => d.ruleId).sort();
}

export function finding(ruleId: string, locations: Location[], extra: Partial<Finding> = {}): Finding {
  return { ruleId, severity: 'error', stage: 'source', message: `test ${ruleId}`, locations, actual: null, expected: null, fix: null, ...extra };
}

export function wholeFileAt(ctx: CheckContext, path: string): Location {
  return { file: `${ctx.config.srcDir}/${path}`, start: { line: 1, column: 1 }, end: { line: 1, column: 1 } };
}

export function textLocation(ctx: CheckContext, file: SourceFile, start: number, end: number): Location {
  const position = positionsOf(file.text as string);
  return { file: `${ctx.config.srcDir}/${file.path}`, start: position(start), end: position(end) };
}

/** One finding per match of the global `pattern` in the text of a file of `kinds`. */
export function textDetector(id: string, pattern: RegExp, kinds: SourceKind[]): Detector {
  return {
    id,
    scope: 'file',
    check(ctx) {
      const file = ctx.file as SourceFile;
      if (!kinds.includes(file.kind) || file.text === null) return [];
      return [...file.text.matchAll(pattern)].map((m) => finding(id, [textLocation(ctx, file, m.index, m.index + m[0].length)]));
    },
  };
}

/** One whole-file finding per file that reaches the detector and satisfies `match`. */
export function wholeFiles(id: string, scope: 'file' | 'once', match: (file: SourceFile) => boolean = () => true): Detector {
  return {
    id,
    scope,
    check(ctx) {
      const files = scope === 'file' ? [ctx.file as SourceFile] : ctx.site.files;
      return files.filter(match).map((f) => finding(id, [wholeFileAt(ctx, f.path)]));
    },
  };
}

export const extension = (...names: string[]) => (file: SourceFile): boolean => names.some((n) => file.path.endsWith(`.${n}`));

/** Every composed-HTML match of the global `pattern`, mapped back to its source. */
export function composedMatches(ctx: CheckContext, pattern: RegExp): Location[][] {
  const composition = ctx.composition;
  if (composition === undefined || ctx.composed === undefined) assert.fail('a page detector gets composed and composition');
  return [...ctx.composed.html.matchAll(pattern)].map((m) => locateComposed(composition.spans, m.index, m.index + m[0].length));
}

/** Test-only css/syntax, following the catalog: one finding when postcss throws. */
export function cssSyntax(): Detector {
  return {
    id: 'css/syntax',
    scope: 'file',
    check(ctx) {
      const file = ctx.file as SourceFile;
      if (file.kind !== 'css' || file.text === null) return [];
      try {
        postcss.parse(file.text);
        return [];
      } catch {
        return [finding('css/syntax', [wholeFileAt(ctx, file.path)])];
      }
    },
  };
}

/** Test-only js/syntax, following the catalog's two-stage parse. `calls` records each run. */
export function jsSyntax(calls: string[] = []): Detector {
  return {
    id: 'js/syntax',
    scope: 'file',
    check(ctx) {
      const file = ctx.file as SourceFile;
      if (file.kind !== 'js' || file.text === null) return [];
      calls.push(file.path);
      try {
        parseJs(file.text, { ecmaVersion: 'latest', sourceType: 'script' });
        return [];
      } catch {
        try {
          const tree = parseJs(file.text, { ecmaVersion: 'latest', sourceType: 'module' });
          if (tree.body.some((n) => /^(Import|Export\w+)Declaration$/.test(n.type))) return [];
        } catch {
          // neither a script nor a module
        }
        return [finding('js/syntax', [wholeFileAt(ctx, file.path)])];
      }
    },
  };
}

/** Test-only files/utf8. */
export function utf8(): Detector {
  return wholeFiles('files/utf8', 'file', (f) => extension('html', 'css', 'js', 'svg')(f) && f.text === null);
}

/** The effective config of a default project, for the pure functions of resolve.ts. */
export function effective(overrides: Partial<EffectiveConfig> = {}): EffectiveConfig {
  return {
    projectRoot: '/project', srcDir: 'src', outDir: 'dist', siteUrl: 'https://example.com', basePath: '', preset: 'internal-docs',
    levels: {}, lang: 'en', globalCss: [], globalJs: [], pageJs: [], redirects: {}, allowExternalRedirects: false,
    allowExternalResources: [], rules: {}, approvals: [], ...overrides,
  };
}

export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
