/*
 * The handoff from the CLI to the build session (U5) and the dev server (U6): module
 * path, export name, argument order and values, return shapes, and the U1-alone
 * behavior (an absent entry is a fault, never a pass). REQ-022, C1-4, deferred finding
 * S1-4. Run in both layouts: the TypeScript sources (type stripping) and the compiled
 * dist/ (rewritten extensions).
 */

import assert from 'node:assert/strict';
import { existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { APPROVAL, SITE } from './helpers/config-cases.ts';
import { summarize } from './helpers/assert.ts';
import { REPO, compiledLayout, linesOf, minimalProject, parseReport, runCli, scratchProject, sourceLayout, type Context, type Layout, type StandIns } from './helpers/layout.ts';

const CONFIG = {
  siteUrl: SITE,
  preset: 'strict',
  levels: { css: 'relaxed' },
  lang: 'en',
  basePath: '/docs',
  globalCss: ['a.css'],
  redirects: { '/old/': '/new/' },
  rules: { 'css/no-important': 'off', 'css/selector-max-specificity': { max: '0,3,0' } },
  approvals: [APPROVAL],
};

const EXPECTED_WITHOUT_ROOT = {
  srcDir: 'src',
  outDir: 'dist',
  siteUrl: SITE,
  basePath: '/docs',
  preset: 'strict',
  levels: { css: 'relaxed' },
  lang: 'en',
  globalCss: ['a.css'],
  globalJs: [],
  pageJs: [],
  redirects: { '/old/': '/new/' },
  allowExternalRedirects: false,
  allowExternalResources: [],
  rules: { 'css/no-important': 'off', 'css/selector-max-specificity': { max: '0,3,0' } },
  approvals: [APPROVAL],
};

function project(t: Context, extra: Record<string, string> = {}): string {
  return scratchProject(t, {
    'kumito.config.jsonc': `// handoff test\n${JSON.stringify(CONFIG, null, 2)}\n`,
    'src/index.html': '<!doctype html>\n',
    'src/a.css': 'a{}\n',
    ...extra,
  });
}

const sameDir = (a: string, b: string): boolean => realpathSync.native(a) === realpathSync.native(b);

const layouts: [string, (t: Context, s?: StandIns) => Layout][] = [
  ['source layout (src/cli.ts)', sourceLayout],
  ['compiled layout (dist/cli.js)', compiledLayout],
];

for (const [name, make] of layouts) {
  describe(`handoff in the ${name}`, () => {
    test('check --format json calls runSession("check", EffectiveConfig, "json", context) once and reports its result', async (t) => {
      const layout = make(t);
      const diagnostics = [
        { ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'm', locations: [{ file: 'src/a.css', start: { line: 1, column: 1 }, end: { line: 1, column: 4 } }], actual: null, expected: null, fix: null },
      ];
      const dir = project(t, { 'stand-in.json': JSON.stringify({ diagnostics, error: false }) });
      const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
      assert.equal(r.code, 1, r.stdout + r.stderr);
      const report = parseReport(r.stdout);
      assert.equal(report.result, 'fail');
      assert.deepEqual(report.diagnostics, diagnostics);
      const calls = layout.calls('session');
      assert.equal(calls.length, 1);
      const call = calls[0];
      assert.equal(call.argc, 4, 'four arguments: command, config, format, context');
      assert.equal(call.command, 'check');
      assert.equal(call.format, 'json');
      const { projectRoot, ...rest } = call.config;
      assert.ok(sameDir(projectRoot, dir), `projectRoot ${projectRoot}`);
      assert.deepEqual(rest, EXPECTED_WITHOUT_ROOT);
    });

    test('a minimal config reaches the session as the full-default EffectiveConfig (AC-6)', async (t) => {
      const layout = make(t);
      const dir = scratchProject(t, minimalProject());
      const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
      assert.equal(r.code, 0, r.stdout + r.stderr);
      const [call] = layout.calls('session');
      const { projectRoot, ...rest } = call.config;
      assert.ok(sameDir(projectRoot, dir));
      assert.deepEqual(rest, {
        srcDir: 'src',
        outDir: 'dist',
        siteUrl: SITE,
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
      });
      assert.deepEqual(Object.keys(call.config).sort(), [
        'allowExternalRedirects', 'allowExternalResources', 'approvals', 'basePath', 'globalCss', 'globalJs', 'lang', 'levels',
        'outDir', 'pageJs', 'preset', 'projectRoot', 'redirects', 'rules', 'siteUrl', 'srcDir',
      ]);
    });

    test('a session result in any order is reported sorted; extra producer keys never leak', async (t) => {
      const layout = make(t);
      const loc = (file: string, line: number) => [{ file, start: { line, column: 1 }, end: { line, column: 2 } }];
      const diagnostics = [
        { ruleId: 'r/b', severity: 'error', stage: 'source', message: 'b', locations: loc('src/b.css', 1), actual: null, expected: null, fix: null, extra: 'x' },
        { ruleId: 'r/a', severity: 'error', stage: 'source', message: 'a', locations: loc('src/a.css', 2), actual: null, expected: null, fix: null },
      ];
      const dir = project(t, { 'stand-in.json': JSON.stringify({ diagnostics, error: false }) });
      const r = await runCli(layout.cli, ['build', '--format', 'json'], { cwd: dir });
      assert.equal(r.code, 1, r.stderr);
      const report = parseReport(r.stdout);
      assert.equal(report.command, 'build');
      assert.deepEqual(report.diagnostics.map((d: any) => d.ruleId), ['r/a', 'r/b']);
      assert.ok(!r.stdout.includes('"extra"'));
    });

    test('build (text by default) calls runSession("build", EffectiveConfig, "text", context)', async (t) => {
      const layout = make(t);
      const dir = project(t);
      const r = await runCli(layout.cli, ['build'], { cwd: dir });
      assert.equal(r.code, 0, r.stdout + r.stderr);
      assert.equal(r.stdout, '0 errors, 0 pending approvals\n');
      const [call] = layout.calls('session');
      assert.equal(call.command, 'build');
      assert.equal(call.format, 'text');
      assert.equal(call.argc, 4);
    });

    test('--config with an absolute path: projectRoot is exactly its directory', async (t) => {
      const layout = make(t);
      const dir = project(t);
      const other = scratchProject(t, {});
      const r = await runCli(layout.cli, ['check', '--format=json', `--config=${join(dir, 'kumito.config.jsonc')}`], { cwd: other });
      assert.equal(r.code, 0, r.stdout + r.stderr);
      assert.equal(layout.calls('session')[0].config.projectRoot, dir);
    });

    test('dev --config k.jsonc --port 8080 calls runDev("k.jsonc", 8080)', async (t) => {
      const layout = make(t);
      const dir = scratchProject(t, {});
      const r = await runCli(layout.cli, ['dev', '--config', 'k.jsonc', '--port', '8080'], { cwd: dir });
      assert.equal(r.code, 0, r.stdout + r.stderr);
      assert.equal(r.stdout, '');
      const calls = layout.calls('dev');
      assert.equal(calls.length, 1);
      assert.deepEqual({ argc: calls[0].argc, configArg: calls[0].configArg, port: calls[0].port }, { argc: 3, configArg: 'k.jsonc', port: 8080 });
      assert.ok(sameDir(calls[0].cwd, dir), 'cwd is the current directory');
      assert.deepEqual(layout.calls('session'), []);
    });

    test('dev alone calls runDev(undefined, 3000) without reading a config itself', async (t) => {
      const layout = make(t);
      const dir = scratchProject(t, { 'kumito.config.jsonc': '{ broken' });
      const r = await runCli(layout.cli, ['dev'], { cwd: dir });
      assert.equal(r.code, 0, r.stdout + r.stderr);
      const [call] = layout.calls('dev');
      assert.equal(call.configArgUndefined, true);
      assert.equal(call.port, 3000);
      assert.equal(call.argc, 3);
    });

    test('dev outcomes map to exit codes; anything else is 2', async (t) => {
      const layout = make(t);
      const dir = scratchProject(t, {});
      for (const [outcome, code] of [['pass', 0], ['fail', 1], ['error', 2], ['bogus', 2]] as const) {
        const r = await runCli(layout.cli, ['dev'], { cwd: dir, env: { KUMITO_TEST_DEV_OUTCOME: outcome } });
        assert.equal(r.code, code, `${outcome}: ${r.stderr}`);
        assert.equal(r.stdout, '', 'dev never writes a report on stdout');
      }
    });

    test('without the session and dev entries: check/build are a fault (never pass), dev is one stderr line', async (t) => {
      const layout = make(t, { session: false, dev: false });
      const dir = project(t);
      const json = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
      assert.equal(json.code, 2, json.stderr);
      const report = parseReport(json.stdout);
      assert.equal(report.result, 'error');
      assert.equal(report.diagnostics.length, 1);
      assert.equal(report.diagnostics[0].ruleId, 'kumito/internal');
      assert.equal(report.diagnostics[0].stage, 'runtime');
      assert.deepEqual(report.diagnostics[0].locations, []);
      assert.match(report.diagnostics[0].message, /^internal fault: /);
      const text = await runCli(layout.cli, ['build'], { cwd: dir });
      assert.equal(text.code, 2);
      assert.match(text.stdout, /^kumito: error kumito\/internal internal fault: .*\n1 errors, 0 pending approvals\n$/s);
      const dev = await runCli(layout.cli, ['dev'], { cwd: dir });
      assert.equal(dev.code, 2);
      assert.equal(dev.stdout, '');
      assert.equal(linesOf(dev.stderr).length, 1, summarize(dev.stderr));
      assert.match(dev.stderr, /^kumito: error kumito\/internal \S.*\n$/, 'REQ-007: the SPEC-10 form of a diagnostic without a position');
    });
  });
}

describe('malformed entries are internal faults', () => {
  const sessions: [string, string][] = [
    ['wrong export name', `export function runCheck() { return { diagnostics: [], error: false }; }`],
    ['default export only', `export default function runSession() { return { diagnostics: [], error: false }; }`],
    ['non-function export', `export const runSession = { diagnostics: [], error: false };`],
    ['returns null', `export function runSession() { return null; }`],
    ['returns undefined', `export function runSession() {}`],
    ['returns an empty object', `export function runSession() { return {}; }`],
    ['diagnostics not an array', `export function runSession() { return { diagnostics: 'x', error: false }; }`],
    ['error not a boolean', `export function runSession() { return { diagnostics: [], error: 'no' }; }`],
    ['resolves to a malformed value', `export async function runSession() { return { diagnostics: null, error: false }; }`],
    ['module that fails to load', `throw new Error('load failure');`],
    ['module with a syntax error', `export function runSession( {`],
  ];
  for (const [name, session] of sessions) {
    test(`session: ${name} -> one kumito/internal, exit 2`, async (t) => {
      const layout = sourceLayout(t, { session });
      const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: project(t) });
      assert.equal(r.code, 2, r.stdout + r.stderr);
      const report = parseReport(r.stdout);
      assert.equal(report.result, 'error');
      assert.deepEqual(report.diagnostics.map((d: any) => d.ruleId), ['kumito/internal']);
    });
  }

  const devs: [string, string][] = [
    ['wrong export name', `export function runServer() { return 'pass'; }`],
    ['non-function export', `export const runDev = 'pass';`],
    ['throws', `export function runDev() { throw new Error('dev boom\\nsecond line'); }`],
    ['rejects', `export async function runDev() { throw new Error('dev boom'); }`],
    ['module that fails to load', `throw new Error('load failure');`],
  ];
  for (const [name, dev] of devs) {
    test(`dev: ${name} -> exit 2, one stderr line, empty stdout (S1-4)`, async (t) => {
      const layout = sourceLayout(t, { dev });
      const r = await runCli(layout.cli, ['dev'], { cwd: scratchProject(t, {}) });
      assert.equal(r.code, 2);
      assert.equal(r.stdout, '');
      assert.equal(linesOf(r.stderr).length, 1, summarize(r.stderr));
      assert.match(r.stderr, /^kumito: error kumito\/internal \S.*\n$/, 'REQ-007: ruleId kumito/internal, no position, one line');
    });
  }
});

test('the repository CLI alone (no U5 session yet): check is a fault, exit 2, never pass', { skip: existsSync(join(REPO, 'src', 'session', 'index.ts')) ? 'the U5 session exists in this repository' : false }, async (t) => {
  const r = await runCli(join(REPO, 'src', 'cli.ts'), ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()) });
  assert.equal(r.code, 2, r.stderr);
  const report = parseReport(r.stdout);
  assert.equal(report.result, 'error');
  assert.deepEqual(report.diagnostics.map((d: any) => d.ruleId), ['kumito/internal']);
});

test('the repository CLI alone (no U6 dev yet): dev exits 2 with one stderr line', { skip: existsSync(join(REPO, 'src', 'dev', 'index.ts')) ? 'the U6 dev server exists in this repository' : false }, async (t) => {
  const r = await runCli(join(REPO, 'src', 'cli.ts'), ['dev'], { cwd: scratchProject(t, minimalProject()) });
  assert.equal(r.code, 2);
  assert.equal(r.stdout, '');
  assert.equal(linesOf(r.stderr).length, 1);
  assert.match(r.stderr, /^kumito: error kumito\/internal \S.*\n$/);
});
