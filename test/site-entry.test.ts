/*
 * The U2 entry contract (issue #4): REQ-001, REQ-016, REQ-018, REQ-020, AC-1, and the
 * deferred plan-review finding S1-1 (an environment skip must never hide a portable
 * failure).
 *
 * All-rules shape: no single tree can trigger all 13 rules, because
 * core/outer-layout-document needs a root layout (without <html>) and core/no-outer-layout
 * needs a page that no outer layout covers, while a root layout covers every page outside
 * a group and every error page. So the shape is asserted over two trees: tree A triggers
 * 12 rules, tree B triggers core/no-outer-layout. Each rule is its own child test; only the
 * child tests of an environment-dependent witness (`con.html`, a link) may skip, and only
 * when the OS refused that witness. On POSIX every witness must be created.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs, { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, test } from 'node:test';
import { outcomeOf } from '../src/config/diagnostics.ts';
import { resolveSite } from '../src/site/index.ts';
import type { Diagnostic } from '../src/types.ts';
import { summarize } from './helpers/assert.ts';
import { REPO, childEnv, scratch, writeTree, type Context } from './helpers/layout.ts';
import {
  CONFIG_NAME,
  FAULT_IDS,
  STAGE,
  U2_RULES,
  assertFault,
  assertShape,
  byRule,
  createOrSkip,
  makeLink,
  resolveAt,
  resolveTree,
  siteConfig,
  siteProject,
  skipUnlessCreated,
  tryCreate,
  whole,
  type Creation,
  type Resolved,
} from './helpers/site.ts';

const OUTER = '<!doctype html>\n<html lang="en">\n<head><title>%s</title></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n';
const PAGE = '<p>x</p>\n';

/** Catalog `spec.expected` of `id`, normalized: a quoted literal `'…'.` gives the text inside. */
function catalogExpected(id: string): string | null {
  for (const name of ['files', 'js', 'html']) {
    const catalog = JSON.parse(readFileSync(join(REPO, 'catalog', `${name}.json`), 'utf8')) as { rules: { id: string; spec: { expected: string | null } }[] };
    const rule = catalog.rules.find((r) => r.id === id);
    if (rule === undefined) continue;
    const raw = rule.spec.expected;
    if (raw === null || raw === undefined || raw === 'None') return null;
    return /^'(.*)'\.$/.exec(raw)?.[1] ?? raw;
  }
  throw new Error(`rule ${id} is not in the catalog`);
}

/** Catalog `stage` of `id`. */
function catalogStage(id: string): string {
  for (const name of ['files', 'js', 'html']) {
    const catalog = JSON.parse(readFileSync(join(REPO, 'catalog', `${name}.json`), 'utf8')) as { rules: { id: string; stage: string }[] };
    const rule = catalog.rules.find((r) => r.id === id);
    if (rule !== undefined) return rule.stage;
  }
  throw new Error(`rule ${id} is not in the catalog`);
}

describe('REQ-001 the catalog is the oracle of stage and expected', () => {
  test('every U2 rule exists in the catalog with the stage the tests use', () => {
    for (const id of U2_RULES) assert.equal(catalogStage(id), STAGE[id], id);
  });

  test('the normalizer keeps files/parts-content literal at .html or .css', () => {
    assert.equal(catalogExpected('files/parts-content'), '.html or .css');
    assert.equal(catalogExpected('files/symlink'), null);
  });
});

// ---- the all-rules shape test, two trees (S1-1: per-rule child tests) ----

type Witness = { actual: string | null; file: string | null; tree: 'A' | 'B'; creation?: 'con' | 'link' };

const WITNESS: Record<string, Witness> = {
  'files/symlink': { actual: null, file: 'src/linked-dir', tree: 'A', creation: 'link' },
  'files/name-chars': { actual: 'Guide.html', file: 'src/Guide.html', tree: 'A' },
  'files/windows-reserved': { actual: 'con.html', file: 'src/con.html', tree: 'A', creation: 'con' },
  'files/reserved-dir': { actual: '_drafts', file: 'src/_drafts', tree: 'A' },
  'files/error-page-place': { actual: '700.html', file: 'src/700.html', tree: 'A' },
  'files/parts-content': { actual: '.png', file: 'src/_parts/logo.png', tree: 'A' },
  'files/orphan-css': { actual: 'x.css', file: 'src/x.css', tree: 'A' },
  'files/route-conflict': { actual: 'sitemap.xml', file: 'src/sitemap.xml', tree: 'A' },
  'js/entry-policy': { actual: null, file: 'src/x.mjs', tree: 'A' },
  'js/page-allow-valid': { actual: 'missing.html', file: null, tree: 'A' },
  'core/outer-layout-document': { actual: null, file: 'src/layout.html', tree: 'A' },
  'core/inner-layout-document': { actual: null, file: 'src/docs/layout.html', tree: 'A' },
  'core/no-outer-layout': { actual: null, file: 'src/index.html', tree: 'B' },
};

describe('all 13 U2 rules: shape, stage, actual and expected (REQ-001, REQ-020, C1-2, S1-1)', () => {
  let a: Resolved;
  let b: Resolved;
  const created: Record<'con' | 'link', Creation> = { con: { created: false, reason: 'not attempted' }, link: { created: false, reason: 'not attempted' } };

  // Created while the suite is defined, removed by the suite's `after` hook.
  const suite = { after: (fn?: () => unknown) => after(() => void fn?.()) } as unknown as Context;
  const treeA = siteProject(suite, {
      'layout.html': '<main><kumito-slot></kumito-slot></main>\n',
      'index.html': PAGE,
      'Guide.html': PAGE,
      '_drafts/x.html': PAGE,
      '700.html': PAGE,
      '_parts/logo.png': 'x',
      'x.css': 'a{}\n',
      'sitemap.xml': '<urlset/>\n',
      'x.mjs': 'export {};\n',
      'docs/layout.html': '<body>\n<kumito-slot></kumito-slot>\n</body>\n',
      'docs/a.html': PAGE,
      'real-dir/a.html': PAGE,
  });
  const treeB = siteProject(suite, { '(g)/layout.html': OUTER, '(g)/a.html': PAGE, 'index.html': PAGE });

  before(async () => {
    const { root, src } = treeA;
    // Creation is separated from skipping: on POSIX these throw (a failure of every child test).
    created.con = tryCreate(src, 'con.html', () => writeFileSync(join(src, 'con.html'), PAGE));
    created.link = tryCreate(src, 'linked-dir', makeLink(src, 'linked-dir', 'real-dir', 'dir'));
    if (process.platform !== 'win32') assert.ok(created.con.created && created.link.created, 'POSIX must create every witness');
    a = await resolveAt(root, { pageJs: ['missing.html'] });
    b = await resolveAt(treeB.root);
  });

  for (const id of U2_RULES) {
    const w = WITNESS[id] as Witness;
    test(`${id} is produced with its catalog stage, actual and expected`, (t) => {
      if (w.creation !== undefined && !skipUnlessCreated(t, created[w.creation])) return;
      const r = w.tree === 'A' ? a : b;
      const found = byRule(r.diagnostics, id);
      assert.equal(found.length, 1, `${id}: ${summarize(r.diagnostics)}`);
      const d = found[0] as Diagnostic;
      assertShape(d, id);
      assert.equal(d.stage, catalogStage(id));
      assert.equal(d.actual, w.actual);
      assert.equal(d.expected, catalogExpected(id));
      if (w.file === null) assert.deepEqual(d.locations, []);
      else assert.equal(d.locations[0]?.file, w.file);
      if (id !== 'core/inner-layout-document' && w.file !== null) assert.deepEqual(d.locations[0], whole(w.file));
    });
  }

  test('tree A produces only U2 rule IDs, all with severity error and their catalog stage', () => {
    for (const d of [...a.diagnostics, ...b.diagnostics]) {
      assert.ok((U2_RULES as readonly string[]).includes(d.ruleId), `${d.ruleId} is not a U2 rule`);
      assertShape(d, d.ruleId);
    }
  });

  test('files/parts-content expected is the literal .html or .css', () => {
    assert.equal(byRule(a.diagnostics, 'files/parts-content')[0]?.expected, '.html or .css');
  });
});

// ---- S1-1: a skipped environment case never hides a portable failure ----

describe('S1-1 harness: skip isolation of createOrSkip', () => {
  function runChildTest(t: { after(fn: () => void): void }, body: string): { status: number | null; out: string } {
    const dir = scratch(t, 'kumito-skip-');
    const helper = pathToFileURL(join(REPO, 'test', 'helpers', 'site.ts')).href;
    const file = join(dir, 'isolation.test.mjs');
    writeFileSync(
      file,
      `import assert from 'node:assert/strict';
import { test } from 'node:test';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createOrSkip } from ${JSON.stringify(helper)};
const refuse = () => { throw Object.assign(new Error('refused'), { code: 'EINVAL' }); };
${body}
`,
    );
    const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], { cwd: dir, env: childEnv(), encoding: 'utf8', timeout: 60_000 });
    return { status: result.status, out: `${result.stdout}\n${result.stderr}` };
  }

  test('a failing portable sibling next to a skipped (refused) case makes the run exit non-zero', (t) => {
    const { status, out } = runChildTest(
      t,
      `test('parent', async (t) => {
  await t.test('environment case', (c) => {
    if (!createOrSkip(c, ${JSON.stringify(REPO)}, 'never-created-name', refuse, 'win32')) return;
    assert.fail('unreachable');
  });
  await t.test('portable case', () => { assert.equal(1, 2); });
});`,
    );
    assert.notEqual(status, 0, out);
    assert.match(out, /# fail [1-9]/, out);
    assert.match(out, /# skipped 1/, out);
  });

  test('control: the same skipped case with a passing sibling exits 0 and records the skip', (t) => {
    const { status, out } = runChildTest(
      t,
      `test('parent', async (t) => {
  await t.test('environment case', (c) => {
    if (!createOrSkip(c, ${JSON.stringify(REPO)}, 'never-created-name', refuse, 'win32')) return;
    assert.fail('unreachable');
  });
  await t.test('portable case', () => { assert.equal(1, 1); });
});`,
    );
    assert.equal(status, 0, out);
    assert.match(out, /# skipped 1/, out);
    assert.match(out, /# fail 0/, out);
  });

  test('on POSIX a refused creation is a failure, never a skip', (t) => {
    const { status, out } = runChildTest(
      t,
      `test('environment case', (c) => {
  createOrSkip(c, ${JSON.stringify(REPO)}, 'never-created-name', refuse, 'linux');
});`,
    );
    assert.notEqual(status, 0, out);
    assert.match(out, /# skipped 0/, out);
  });

  test('a missing parent is created first, so it is never a reason to skip', (t) => {
    const dir = scratch(t, 'kumito-parent-');
    const parent = join(dir, 'a', 'b');
    const result = tryCreate(parent, 'x.html', () => writeFileSync(join(parent, 'x.html'), 'x'), 'win32');
    assert.deepEqual(result, { created: true });
  });

  test('on win32 a name the OS silently trims is a skip; elsewhere it is a failure', (t) => {
    const dir = scratch(t, 'kumito-trim-');
    const trimmed = () => writeFileSync(join(dir, 'a.html'), 'x');
    assert.equal(tryCreate(dir, 'a.html ', trimmed, 'win32').created, false);
    assert.throws(() => tryCreate(dir, 'b.html ', () => writeFileSync(join(dir, 'b.html'), 'x'), 'linux'));
  });

  test('an unexpected error code is rethrown even on win32', (t) => {
    const dir = scratch(t, 'kumito-code-');
    assert.throws(() => tryCreate(dir, 'x', () => { throw Object.assign(new Error('x'), { code: 'EIO' }); }, 'win32'), /x/);
  });
});

// ---- AC-1: the configuration file is never opened; no output, no signal handler ----

describe('AC-1 side effects (REQ-001)', () => {
  test('AC-1 a spy on node:fs and node:fs/promises sees no access to the configuration file', async (t) => {
    const { root } = siteProject(t, { 'layout.html': OUTER, 'index.html': PAGE, img: 'x' });
    const configPath = join(root, CONFIG_NAME);
    writeFileSync(configPath, JSON.stringify({ siteUrl: 'https://example.com', redirects: { '/img/': '/' } }));
    const seen: string[] = [];
    const record = (path: unknown) => {
      if (typeof path === 'string' || path instanceof URL || Buffer.isBuffer(path)) seen.push(resolve(path instanceof URL ? path.pathname : String(path)));
    };
    const spy = <T extends object>(target: T, names: string[]) => {
      for (const name of names) {
        const original = (target as Record<string, unknown>)[name];
        if (typeof original !== 'function') continue;
        t.mock.method(target as Record<string, (...args: unknown[]) => unknown>, name, function (this: unknown, path: unknown, ...rest: unknown[]) {
          record(path);
          return (original as (...args: unknown[]) => unknown).call(this, path, ...rest);
        });
      }
    };
    spy(fs.promises, ['open', 'readFile', 'stat', 'lstat', 'access', 'opendir', 'readdir', 'realpath']);
    spy(fs, ['openSync', 'readFileSync', 'statSync', 'lstatSync', 'existsSync', 'accessSync', 'readdirSync', 'realpathSync', 'open', 'readFile', 'stat', 'lstat']);
    syncBuiltinESMExports();
    let r: Resolved;
    try {
      r = await resolveAt(root, { redirects: { '/img/': '/' } });
    } finally {
      t.mock.restoreAll();
      syncBuiltinESMExports();
    }
    assert.ok(seen.length > 0, 'the spy observed the walk');
    assert.ok(!seen.includes(resolve(configPath)), `the configuration file was touched: ${summarize(seen)}`);
    assert.deepEqual(byRule(r.diagnostics, 'files/route-conflict')[0]?.locations[1], whole(CONFIG_NAME));
  });

  test('AC-7 S1-2 configFile.name config/site.jsonc: redirect /img/ + asset img -> one conflict located at src/img, then config/site.jsonc 1:1; the file is never opened, read or stat-ed', async (t) => {
    const NAME = 'config/site.jsonc';
    const { root } = siteProject(t, { 'layout.html': OUTER, 'index.html': PAGE, img: 'x' });
    const configPath = join(root, 'config', 'site.jsonc');
    fs.mkdirSync(join(root, 'config'), { recursive: true });
    writeFileSync(configPath, JSON.stringify({ siteUrl: 'https://example.com', redirects: { '/img/': '/' } }));
    // A decoy at the default name: an implementation that hard-codes it would touch or cite it.
    const decoyPath = join(root, CONFIG_NAME);
    writeFileSync(decoyPath, '{}');
    const seen: string[] = [];
    const record = (path: unknown) => {
      if (typeof path === 'string' || path instanceof URL || Buffer.isBuffer(path)) seen.push(resolve(path instanceof URL ? path.pathname : String(path)));
    };
    const spy = <T extends object>(target: T, names: string[]) => {
      for (const name of names) {
        const original = (target as Record<string, unknown>)[name];
        if (typeof original !== 'function') continue;
        t.mock.method(target as Record<string, (...args: unknown[]) => unknown>, name, function (this: unknown, path: unknown, ...rest: unknown[]) {
          record(path);
          return (original as (...args: unknown[]) => unknown).call(this, path, ...rest);
        });
      }
    };
    spy(fs.promises, ['open', 'readFile', 'stat', 'lstat', 'access', 'opendir', 'readdir', 'realpath']);
    spy(fs, ['openSync', 'readFileSync', 'statSync', 'lstatSync', 'existsSync', 'accessSync', 'readdirSync', 'realpathSync', 'open', 'readFile', 'stat', 'lstat']);
    syncBuiltinESMExports();
    let r: Resolved;
    try {
      r = await resolveAt(root, { redirects: { '/img/': '/' } }, NAME);
    } finally {
      t.mock.restoreAll();
      syncBuiltinESMExports();
    }
    assert.ok(seen.length > 0, 'the spy observed the walk');
    assert.ok(!seen.includes(resolve(configPath)), `config/site.jsonc was touched: ${summarize(seen)}`);
    assert.ok(!seen.includes(resolve(decoyPath)), `the default config name was touched: ${summarize(seen)}`);
    assert.equal(r.diagnostics.filter((d) => d.stage === 'runtime').length, 0, summarize(r.diagnostics));
    const conflicts = byRule(r.diagnostics, 'files/route-conflict');
    assert.equal(conflicts.length, 1, summarize(r.diagnostics));
    assert.deepEqual(conflicts[0]?.locations, [whole('src/img'), whole(NAME)]);
    assert.deepEqual(conflicts[0]?.locations[1], { file: 'config/site.jsonc', start: { line: 1, column: 1 }, end: { line: 1, column: 1 } });
  });

  test('AC-1 a configuration file name that does not exist works: it is only a location', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, img: 'x' }, { redirects: { '/img/': '/' } }, 'nowhere/missing.jsonc');
    assert.equal(r.diagnostics.filter((d) => d.stage === 'runtime').length, 0, summarize(r.diagnostics));
    assert.deepEqual(byRule(r.diagnostics, 'files/route-conflict')[0]?.locations[1], whole('nowhere/missing.jsonc'));
  });

  test('AC-1 nothing on stdout or stderr, no signal handler, no exit code, no file written', (t) => {
    const { root } = siteProject(t, { 'layout.html': OUTER, 'index.html': PAGE, 'Bad.html': PAGE, 'x.css': 'a{}' });
    const before = listTree(root);
    const out = join(scratch(t, 'kumito-site-out-'), 'result.json');
    const entry = pathToFileURL(join(REPO, 'src', 'site', 'index.ts')).href;
    const script = `
      import { writeFileSync } from 'node:fs';
      const { resolveSite } = await import(${JSON.stringify(entry)});
      const sigint = process.listenerCount('SIGINT');
      const sigterm = process.listenerCount('SIGTERM');
      const config = ${JSON.stringify(siteConfig(root))};
      const result = await resolveSite(config, 'kumito.config.jsonc');
      writeFileSync(${JSON.stringify(out)}, JSON.stringify({
        sigint: process.listenerCount('SIGINT') - sigint,
        sigterm: process.listenerCount('SIGTERM') - sigterm,
        exitCode: process.exitCode ?? null,
        rules: result.diagnostics.map((d) => d.ruleId).sort(),
        files: result.site.files.map((f) => f.path),
      }));
    `;
    const run = spawnSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', script], { cwd: root, env: childEnv(), encoding: 'utf8', timeout: 60_000 });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, '');
    assert.equal(run.stderr, '');
    const got = JSON.parse(readFileSync(out, 'utf8'));
    assert.deepEqual(got, { sigint: 0, sigterm: 0, exitCode: null, rules: ['files/name-chars', 'files/orphan-css'], files: ['Bad.html', 'index.html', 'layout.html', 'x.css'] });
    assert.deepEqual(listTree(root), before, 'nothing was written to the project');
  });
});

function listTree(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const rel = prefix === '' ? name : `${prefix}/${name}`;
    const st = statSync(full);
    out.push(`${rel}:${st.isDirectory() ? 'dir' : st.size}`);
    if (st.isDirectory()) out.push(...listTree(full, rel));
  }
  return out;
}

// ---- results, locations, determinism, failure guarantee ----

describe('the result (REQ-001, REQ-016, REQ-018)', () => {
  test('files are sorted; every location is under srcDir except redirect locations', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'b.html': PAGE, 'a/Z.html': PAGE, 'a-b.css': 'a{}', img: 'x' }, { redirects: { '/img/': '/' } });
    const paths = r.site.files.map((f) => f.path);
    assert.deepEqual(paths, ['a-b.css', 'a/Z.html', 'b.html', 'img', 'layout.html']);
    for (const d of r.diagnostics) {
      for (const l of d.locations) assert.ok(l.file.startsWith('src/') || l.file === CONFIG_NAME, l.file);
      assertShape(d, d.ruleId);
    }
  });

  test('only the 13 rule IDs and the two runtime fault IDs ever occur (no files/junk, files/allowed-ext, site/redirect-valid)', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'a.bak': 'x', 'x.exe': 'x', 'guide.html': PAGE, 'b.mjs': 'x', 'Bad.css': 'a{}' }, { redirects: { '/guide/': '/x/' } });
    const allowed = new Set<string>([...U2_RULES, ...FAULT_IDS]);
    for (const d of r.diagnostics) assert.ok(allowed.has(d.ruleId), d.ruleId);
    for (const id of ['files/junk', 'files/allowed-ext', 'site/redirect-valid', 'files/utf8']) assert.equal(byRule(r.diagnostics, id).length, 0, id);
  });

  test('a nested srcDir: locations are config.srcDir + / + the srcDir-relative path', async (t) => {
    const root = scratch(t, 'kumito-nested-');
    writeTree(root, { 'site/src/layout.html': OUTER, 'site/src/Bad.html': PAGE });
    const r = await resolveAt(root, { srcDir: 'site/src' });
    assert.deepEqual(byRule(r.diagnostics, 'files/name-chars')[0]?.locations, [whole('site/src/Bad.html')]);
    assert.deepEqual(r.site.files.map((f) => f.path), ['Bad.html', 'layout.html']);
  });

  test('two calls on the same tree give equal results (no state between calls)', async (t) => {
    const { root } = siteProject(t, { 'layout.html': OUTER, 'Bad.html': PAGE, 'x.css': 'a{}', 'a.html': PAGE, 'a/index.html': PAGE });
    const one = await resolveAt(root);
    const two = await resolveAt(root);
    assert.deepEqual(two.diagnostics, one.diagnostics);
    assert.deepEqual(two.site.files.map((f) => [f.path, f.kind, f.url, f.outPath]), one.site.files.map((f) => [f.path, f.kind, f.url, f.outPath]));
  });

  test('a deeply frozen configuration is not mutated (same result, no internal fault)', async (t) => {
    const { root } = siteProject(t, { 'layout.html': OUTER, 'guide.html': PAGE, 'guide.js': 'x', img: 'x', 'x.css': 'a{}' });
    const overrides = { pageJs: ['guide.html', 'guide.html'], globalCss: ['x.css'], redirects: { '/img/': '/' }, rules: { 'files/junk': { allow: ['a.bak'] } } };
    const plain = await resolveSite(siteConfig(root, structuredClone(overrides)), CONFIG_NAME);
    const frozen = deepFreeze(siteConfig(root, structuredClone(overrides)));
    const result = await resolveSite(frozen, CONFIG_NAME);
    assert.deepEqual(result.diagnostics, plain.diagnostics);
    assert.equal(result.diagnostics.some((d) => d.stage === 'runtime'), false, summarize(result.diagnostics));
  });

  test('an unexpected failure (pageJs is not an array) gives one kumito/internal and never rejects', async (t) => {
    const { root } = siteProject(t, { 'layout.html': OUTER, 'index.html': PAGE });
    const config = siteConfig(root, { pageJs: null as unknown as string[] });
    const r = await resolveSite(config, CONFIG_NAME);
    assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
    assertFault(r.diagnostics[0] as Diagnostic, 'kumito/internal', 'pageJs null');
    assert.match((r.diagnostics[0] as Diagnostic).message, /^internal fault: /);
    assert.deepEqual(r.site.files, []);
    assert.deepEqual(r.site.layoutsFor('index.html'), []);
    assert.equal(outcomeOf(r.diagnostics, false), 'error');
  });

  test('a path with control characters is escaped: the message stays one line', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'a\nb"c.html', () => writeFileSync(join(src, 'a\nb"c.html'), PAGE))) return;
    const r = await resolveAt(root);
    const d = byRule(r.diagnostics, 'files/name-chars')[0] as Diagnostic;
    assert.ok(d !== undefined, summarize(r.diagnostics));
    assert.ok(!/[\r\n]/.test(d.message), JSON.stringify(d.message));
    assert.equal(d.actual, 'a\nb"c.html');
  });
});

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

