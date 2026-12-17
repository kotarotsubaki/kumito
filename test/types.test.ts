/*
 * TEST-10 (SPEC-12): `tsc --noEmit` passes and src/types.ts exports exactly the shared
 * types, with the SPEC-12 shapes. REQ-021.
 *
 * The type-level assertions below are checked by `pnpm typecheck` (tsconfig.json
 * includes test/); the runtime tests run that same type check and inspect the module's
 * export list, so a later change to a shared type breaks this test.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type * as T from '../src/types.ts';
import { REPO, TSC_BIN } from './helpers/layout.ts';

// ---- Literal copies of the SPEC-12 pseudo-code ----
type Position = { line: number; column: number };
type Location = { file: string; start: Position; end: Position };
type Severity = 'error' | 'pending-approval';
type Stage = 'config' | 'site' | 'source' | 'composed' | 'runtime';
type Approval = { file: string; rule: string; reason: string; hash: string };
type Diagnostic = {
  ruleId: string;
  severity: Severity;
  stage: Stage;
  message: string;
  locations: Location[];
  actual: string | null;
  expected: string | null;
  fix: string | null;
  approval?: Approval;
};
type Axis = 'html' | 'a11y' | 'seo' | 'css' | 'js' | 'files' | 'site';
type Level = 'relaxed' | 'standard' | 'strict';
type Preset = 'internal-docs' | 'public-docs' | 'relaxed' | 'strict';
type Stop = 'L' | 'C' | 'O';
type CheckStage = 'source' | 'composed' | 'site';
type Options = Record<string, unknown>;
type RuleValue = 'off' | Level | ({ level?: Level } & Options);
type EffectiveConfig = {
  projectRoot: string;
  srcDir: string;
  outDir: string;
  siteUrl: string;
  basePath: string;
  preset: Preset;
  levels: Partial<Record<Axis, Level>>;
  lang: string | null;
  globalCss: string[];
  globalJs: string[];
  pageJs: string[];
  redirects: Record<string, string>;
  allowExternalRedirects: boolean;
  allowExternalResources: string[];
  rules: Record<string, RuleValue>;
  approvals: Approval[];
};
type RuleDef = {
  id: string;
  axis: Axis | null;
  stop: Stop;
  stage: CheckStage;
  defaults: Record<Level, Options | null>;
  optionSchema: object;
  check(ctx: RuleContext, options: Options): Diagnostic[];
};
type ResolvedRule = { def: RuleDef; level: Level | null; options: Options };
type RuleContext = { config: EffectiveConfig; site: SiteModel; file?: SourceFile; composed?: ComposedPage; resolved(id: string): ResolvedRule };
type ComposedPage = { page: string; html: string; origins: Origin[] };
type SourceKind = 'page' | 'error-page' | 'layout' | 'part' | 'css' | 'js' | 'asset';
type SourceFile = { path: string; kind: SourceKind; url?: string; outPath: string | null; bytes: Uint8Array; text: string | null };
type SiteModel = { files: SourceFile[]; layoutsFor(page: string): string[] };
type Origin = { file: string; start: Position; end: Position; includeChain: string[] };

// Mutual assignability, plus equal key sets and equal optionality, so neither a
// widened nor a narrowed shape passes.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type SameKeys<A, B> = Same<keyof A, keyof B>;
type OptionalKeys<A> = { [K in keyof A]-?: {} extends Pick<A, K> ? K : never }[keyof A];
type Check<A, B> = Same<A, B> extends true ? (SameKeys<A, B> extends true ? Same<OptionalKeys<A>, OptionalKeys<B>> : false) : false;
type Assert<X extends true> = X;

export type Assertions = [
  Assert<Check<T.Position, Position>>,
  Assert<Check<T.Location, Location>>,
  Assert<Same<T.Severity, Severity>>,
  Assert<Same<T.Stage, Stage>>,
  Assert<Check<T.Approval, Approval>>,
  Assert<Check<T.Diagnostic, Diagnostic>>,
  Assert<Same<T.Axis, Axis>>,
  Assert<Same<T.Level, Level>>,
  Assert<Same<T.Preset, Preset>>,
  Assert<Same<T.Stop, Stop>>,
  Assert<Same<T.CheckStage, CheckStage>>,
  Assert<Same<T.Options, Options>>,
  Assert<Same<T.RuleValue, RuleValue>>,
  Assert<Check<T.EffectiveConfig, EffectiveConfig>>,
  Assert<Check<T.RuleDef, RuleDef>>,
  Assert<Check<T.ResolvedRule, ResolvedRule>>,
  Assert<Check<T.RuleContext, RuleContext>>,
  Assert<Check<T.ComposedPage, ComposedPage>>,
  Assert<Same<T.SourceKind, SourceKind>>,
  Assert<Check<T.SourceFile, SourceFile>>,
  Assert<Check<T.SiteModel, SiteModel>>,
  Assert<Check<T.Origin, Origin>>,
];

const EXPECTED_EXPORTS = [
  'Approval',
  'Axis',
  'CheckStage',
  'ComposedPage',
  'Diagnostic',
  'EffectiveConfig',
  'Level',
  'Location',
  'Options',
  'Origin',
  'Position',
  'Preset',
  'ResolvedRule',
  'RuleContext',
  'RuleDef',
  'RuleValue',
  'Severity',
  'SiteModel',
  'SourceFile',
  'SourceKind',
  'Stage',
  'Stop',
];

test('src/types.ts exports exactly the 22 SPEC-12 types and no runtime value', async () => {
  const source = readFileSync(join(REPO, 'src', 'types.ts'), 'utf8');
  const exported = [...source.matchAll(/^export\s+type\s+([A-Za-z]+)\b/gm)].map((m) => m[1]).sort();
  assert.deepEqual(exported, EXPECTED_EXPORTS);
  assert.doesNotMatch(source, /^export\s+(?!type\b)/m, 'only `export type` declarations');
  const mod = await import('../src/types.ts');
  assert.deepEqual(Object.keys(mod), [], 'no runtime exports');
});

test('tsc -p tsconfig.json (noEmit) passes over src/ and test/, including the assertions above', () => {
  const r = spawnSync(process.execPath, [TSC_BIN, '-p', 'tsconfig.json'], { cwd: REPO, encoding: 'utf8', timeout: 300_000 });
  assert.equal(r.status, 0, `tsc failed:\n${r.stdout}${r.stderr}`);
});

test('the type-level assertions reject a changed shape (self-check of the Check helper)', () => {
  type Widened = Check<{ a: string; b?: number }, { a: string }>;
  type Optional = Check<{ a?: string }, { a: string }>;
  type Narrowed = Check<{ a: 'x' }, { a: string }>;
  const results: [Widened, Optional, Narrowed] = [false, false, false];
  assert.deepEqual(results, [false, false, false]);
});
