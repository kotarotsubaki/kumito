/*
 * Shared helpers of the U2 site-resolution tests (issue #4, REQ-020).
 *
 * - `siteConfig` builds a complete EffectiveConfig with the U1 defaults, so every test
 *   states only what it changes.
 * - `resolveTree` writes `src/<path>` files into a scratch project and runs the real
 *   `resolveSite` entry with the configuration file name `kumito.config.jsonc`.
 * - `tryCreate` / `createOrSkip` create the environment-dependent fixtures (reserved
 *   device names, a trailing dot or space, links). Plan-review finding S1-1: creation is
 *   separated from skipping. `tryCreate` never skips; `createOrSkip(t, …)` skips only the
 *   TestContext it is given, and every caller passes the context of a child test that is
 *   dedicated to the one case that cannot be created, so portable assertions keep running
 *   (and failing) in the parent or sibling tests. On POSIX a creation failure is always a
 *   test failure, never a skip.
 */

import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { resolveSite, type SiteResult } from '../../src/site/index.ts';
import type { Diagnostic, EffectiveConfig, Location } from '../../src/types.ts';
import { summarize } from './assert.ts';
import { scratch, writeTree, type Context } from './layout.ts';

export const CONFIG_NAME = 'kumito.config.jsonc';

/** The 13 rule IDs that U2 detects (issue #4 Scope). */
export const U2_RULES = [
  'files/symlink',
  'files/name-chars',
  'files/windows-reserved',
  'files/reserved-dir',
  'files/error-page-place',
  'files/parts-content',
  'files/orphan-css',
  'files/route-conflict',
  'js/entry-policy',
  'js/page-allow-valid',
  'core/outer-layout-document',
  'core/inner-layout-document',
  'core/no-outer-layout',
] as const;

/** The runtime faults U2 may produce (common rules, SPEC-31). */
export const FAULT_IDS = ['kumito/io-error', 'kumito/internal'] as const;

/** The three name rules of SPEC-14. */
export const NAME_RULES = ['files/name-chars', 'files/windows-reserved', 'files/reserved-dir'];

/** The catalog stage of each U2 rule (REQ-001). */
export const STAGE: Record<string, string> = {
  'files/symlink': 'source',
  'files/name-chars': 'source',
  'files/windows-reserved': 'source',
  'files/reserved-dir': 'source',
  'files/error-page-place': 'source',
  'files/parts-content': 'source',
  'core/outer-layout-document': 'source',
  'core/inner-layout-document': 'source',
  'files/orphan-css': 'site',
  'files/route-conflict': 'site',
  'js/entry-policy': 'site',
  'js/page-allow-valid': 'site',
  'core/no-outer-layout': 'site',
};

/** A full EffectiveConfig with the U1 defaults (validate.ts) and `overrides` on top. */
export function siteConfig(projectRoot: string, overrides: Partial<EffectiveConfig> = {}): EffectiveConfig {
  return {
    projectRoot,
    srcDir: 'src',
    outDir: 'dist',
    siteUrl: 'https://example.com',
    basePath: '',
    preset: 'internal-docs',
    levels: {},
    lang: null,
    globalCss: [],
    globalJs: [],
    pageJs: [],
    redirects: {},
    allowExternalRedirects: false,
    allowExternalResources: [],
    rules: {},
    approvals: [],
    ...overrides,
  };
}

export type Tree = Record<string, string | Uint8Array>;

export type Resolved = SiteResult & { root: string; src: string; config: EffectiveConfig };

/** A scratch project whose `src/` holds `files` (srcDir-relative paths). `src/` always exists. */
export function siteProject(t: Context, files: Tree = {}): { root: string; src: string } {
  const root = scratch(t, 'kumito-site-');
  const src = join(root, 'src');
  mkdirSync(src, { recursive: true });
  writeTree(src, files);
  return { root, src };
}

/** Runs the real entry on an existing project. */
export async function resolveAt(root: string, overrides: Partial<EffectiveConfig> = {}, configName = CONFIG_NAME): Promise<Resolved> {
  const config = siteConfig(root, overrides);
  const result = await resolveSite(config, configName);
  return { ...result, root, src: join(root, 'src'), config };
}

/** Writes `src/<path>` for every entry of `files`, then runs the real entry. */
export async function resolveTree(t: Context, files: Tree, overrides: Partial<EffectiveConfig> = {}, configName = CONFIG_NAME): Promise<Resolved> {
  const { root } = siteProject(t, files);
  return resolveAt(root, overrides, configName);
}

/** The diagnostics with rule `id`. */
export function byRule(diags: Diagnostic[], id: string): Diagnostic[] {
  return diags.filter((d) => d.ruleId === id);
}

/** The location files of one diagnostic, in order. */
export function locFiles(d: Diagnostic): string[] {
  return d.locations.map((l) => l.file);
}

/** Sorted rule IDs of every diagnostic (duplicates kept). */
export function ruleIds(diags: Diagnostic[]): string[] {
  return diags.map((d) => d.ruleId).sort();
}

/** Rule IDs (sorted, duplicates kept) of the diagnostics whose FIRST location is `file`. */
export function rulesAt(diags: Diagnostic[], file: string): string[] {
  return diags.filter((d) => d.locations[0]?.file === file).map((d) => d.ruleId).sort();
}

/** Every location file of every diagnostic. */
export function allLocationFiles(diags: Diagnostic[]): string[] {
  return diags.flatMap((d) => d.locations.map((l) => l.file));
}

export const WHOLE = { start: { line: 1, column: 1 }, end: { line: 1, column: 1 } };

/** `{ file, start 1:1, end 1:1 }`. */
export function whole(file: string): Location {
  return { file, ...WHOLE };
}

/** Exactly one diagnostic of `id`, returned; the message names the full list on failure. */
export function one(diags: Diagnostic[], id: string, context: string): Diagnostic {
  const found = byRule(diags, id);
  if (found.length !== 1) assert.fail(`${context}: expected exactly one ${id}, got ${found.length}: ${summarize(diags)}`);
  return found[0] as Diagnostic;
}

/** Asserts that `diags` has exactly the rule IDs `expected` (order-insensitive, counts exact). */
export function assertRules(diags: Diagnostic[], expected: string[], context: string): void {
  const got = ruleIds(diags);
  const want = [...expected].sort();
  if (JSON.stringify(got) !== JSON.stringify(want)) assert.fail(`${context}: expected rules ${summarize(want)}, got ${summarize(got)}; ${summarize(diags)}`);
}

/** Asserts that `d` is a U2 rule diagnostic with the catalog stage and a one-line message. */
export function assertShape(d: Diagnostic, context: string): void {
  if (d.severity !== 'error') assert.fail(`${context}: severity ${summarize(d)}`);
  const stage = STAGE[d.ruleId];
  if (stage === undefined) assert.fail(`${context}: not a U2 rule ${summarize(d)}`);
  if (d.stage !== stage) assert.fail(`${context}: stage of ${d.ruleId} must be ${stage}, got ${d.stage}`);
  if (typeof d.message !== 'string' || d.message === '' || /[\r\n\u2028\u2029]/.test(d.message)) assert.fail(`${context}: message must be one non-empty line: ${summarize(d.message)}`);
  if (d.fix !== null && (typeof d.fix !== 'string' || /[\r\n]/.test(d.fix))) assert.fail(`${context}: fix must be null or one line: ${summarize(d.fix)}`);
  if (d.approval !== undefined) assert.fail(`${context}: no approval expected ${summarize(d)}`);
}

/** Asserts a runtime fault: severity error, stage runtime, no locations, null fields. */
export function assertFault(d: Diagnostic, id: 'kumito/io-error' | 'kumito/internal', context: string): void {
  if (d.ruleId !== id || d.severity !== 'error' || d.stage !== 'runtime' || d.locations.length !== 0 || d.actual !== null || d.expected !== null) {
    assert.fail(`${context}: expected a ${id} runtime fault, got ${summarize(d)}`);
  }
  if (typeof d.message !== 'string' || /[\r\n]/.test(d.message)) assert.fail(`${context}: one-line message ${summarize(d.message)}`);
}

export type Creation = { created: true } | { created: false; reason: string };

/** Error codes Windows gives for names it does not support (REQ-020). */
const WINDOWS_REFUSAL = new Set(['EPERM', 'EACCES', 'EINVAL', 'ENOENT', 'EISDIR']);

/**
 * Creates the entry `name` inside `parent` with `make()` and reports whether it exists.
 * 1. `parent` is created outside the try, so a missing parent is a test failure.
 * 2. On win32 an error with a code in WINDOWS_REFUSAL is `{ created: false }`; any other
 *    error, and every error on another platform, is rethrown.
 * 3. After success, `readdirSync(parent)` must list exactly `name`. Windows silently trims
 *    a trailing `.` or space: on win32 a missing name is `{ created: false }`, elsewhere a
 *    failure.
 * `platform` exists only so the S1-1 harness test can exercise the win32 branch.
 */
export function tryCreate(parent: string, name: string, make: () => void, platform: string = process.platform): Creation {
  mkdirSync(parent, { recursive: true });
  try {
    make();
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (platform === 'win32' && typeof code === 'string' && WINDOWS_REFUSAL.has(code)) {
      return { created: false, reason: `the OS refused to create ${JSON.stringify(name)} (${code})` };
    }
    throw error;
  }
  if (!readdirSync(parent).includes(name)) {
    if (platform === 'win32') return { created: false, reason: `the OS did not keep the name ${JSON.stringify(name)}` };
    assert.fail(`created ${JSON.stringify(name)} but the listing of ${parent} does not contain it`);
  }
  return { created: true };
}

/** Records a skip on `t` (a child test dedicated to this one case) when `creation` failed. */
export function skipUnlessCreated(t: { skip(message?: string): void }, creation: Creation): boolean {
  if (!creation.created) t.skip(creation.reason);
  return creation.created;
}

/**
 * tryCreate + skipUnlessCreated. Call it ONLY with the context of a child test that
 * asserts nothing but this one environment-dependent case (S1-1).
 */
export function createOrSkip(t: { skip(message?: string): void }, parent: string, name: string, make: () => void, platform: string = process.platform): boolean {
  return skipUnlessCreated(t, tryCreate(parent, name, make, platform));
}

/** A symlink `src/<link>` -> `<target>` (relative), a junction for folders on win32. */
export function makeLink(src: string, link: string, target: string, kind: 'file' | 'dir'): () => void {
  const at = join(src, ...link.split('/'));
  return () => {
    if (kind === 'dir' && process.platform === 'win32') symlinkSync(join(src, ...target.split('/')), at, 'junction');
    else symlinkSync(target, at, kind);
  };
}

/** The parent folder and base name of a srcDir-relative path, as absolute folder + name. */
export function parentAndBase(src: string, rel: string): { parent: string; base: string } {
  const parts = rel.split('/');
  const base = parts.pop() as string;
  return { parent: join(src, ...parts), base };
}
