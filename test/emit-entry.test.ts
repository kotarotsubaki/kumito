/*
 * REQ-001 entry contract of composeSite / emitSite: the runtime-fault boundary
 * (kumito/internal, never a throw), files with null text, no I/O and no process access,
 * determinism, and the shape of every U3 diagnostic over all fixtures.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { readdirSync, readFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { composeSite } from '../src/compose/index.ts';
import { loadConfig } from '../src/config/load.ts';
import { emitSite } from '../src/emit/index.ts';
import { resolveSite } from '../src/site/index.ts';
import type { EffectiveConfig } from '../src/types.ts';
import { summarize } from './helpers/assert.ts';
import { assertInternal, assertU3Shape, DEFAULT_HEAD, outPaths, runFixture, runTree, treeProject, U3_RULES } from './helpers/compose.ts';
import { REPO } from './helpers/layout.ts';

const FIXTURE_NAMES = ['compose-syntax', 'compose-fragment', 'compose-merge', 'compose-origins', 'emit-links', 'emit-basepath', 'emit-head', 'emit-head-manual', 'emit-redirects', 'emit-redirect-relaxed', 'emit-base'];

async function resolved(root: string) {
  const loaded = loadConfig(undefined, root);
  if (loaded.kind !== 'ok') assert.fail(summarize(loaded));
  const site = await resolveSite(loaded.config, loaded.configFile.name);
  return { config: loaded.config, name: loaded.configFile.name, site: site.site };
}

test('REQ-001: a hash collision (same name and hash, different bytes) is exactly one kumito/internal and never a throw', async (t) => {
  const root = treeProject(t, {
    'a/s.html': '<title>A</title>\n<p>a</p>\n', 'a/s.css': '.a{}\n',
    'b/s.html': '<title>B</title>\n<p>b</p>\n', 'b/s.css': '.b{}\n',
    'index.html': '<title>Home</title>\n<p>x</p>\n',
  });
  const { config, name, site } = await resolved(root);
  const fake = { update() { return fake; }, digest() { return '0'.repeat(64); } };
  t.mock.method(crypto, 'createHash', () => fake);
  syncBuiltinESMExports();
  let result;
  try {
    result = emitSite(config, name, site, DEFAULT_HEAD);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.equal(result.diagnostics.length, 1, summarize(result.diagnostics));
  assertInternal(result.diagnostics[0], 'hash collision');
  assert.deepEqual(result.files, []);
  assert.deepEqual(result.pages, []);
});

test('REQ-001: an impossible configuration value is one kumito/internal from both entries, never a throw', async (t) => {
  const root = treeProject(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  const { config, name, site } = await resolved(root);
  const broken = { ...config, globalCss: null } as unknown as EffectiveConfig;
  const emitted = emitSite(broken, name, site, DEFAULT_HEAD);
  assert.equal(emitted.diagnostics.length, 1, summarize(emitted.diagnostics));
  assertInternal(emitted.diagnostics[0], 'emitSite');
  assert.deepEqual([emitted.files, emitted.pages], [[], []]);
  const brokenSite = { files: null, layoutsFor: () => [] } as unknown as typeof site;
  const composed = composeSite(config, name, brokenSite);
  assert.equal(composed.diagnostics.length, 1, summarize(composed.diagnostics));
  assertInternal(composed.diagnostics[0], 'composeSite');
  assert.deepEqual([composed.pages, composed.compositions], [[], []]);
});

test('REQ-001: a throwing layoutsFor is caught at the boundary', async (t) => {
  const root = treeProject(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  const { config, name, site } = await resolved(root);
  const throwing = { files: site.files, layoutsFor: () => { throw new Error('boom\nsecond line'); } };
  const result = emitSite(config, name, throwing, DEFAULT_HEAD);
  assert.equal(result.diagnostics.length, 1);
  assertInternal(result.diagnostics[0], 'layoutsFor');
  assert.doesNotMatch(result.diagnostics[0]!.message, /[\r\n]/);
});

test('REQ-002: a page, layout or part with null text gets no composition and no U3 source diagnostic', async (t) => {
  const bad = new Uint8Array([0x3c, 0x70, 0x3e, 0xff, 0x3c, 0x2f, 0x70, 0x3e]);
  const run = await runTree(t, {
    'index.html': '<title>Home</title>\n<p>x</p>\n',
    'bad.html': bad,
    'uses-part.html': '<title>P</title>\n<kumito-include src="broken"></kumito-include>\n',
    '_parts/broken.html': bad,
    'docs/layout.html': bad,
    'docs/index.html': '<title>D</title>\n<p>d</p>\n',
  });
  const pages = run.result.pages.map((p) => p.page);
  assert.ok(pages.includes('index.html'));
  for (const p of ['bad.html', 'uses-part.html', 'docs/index.html']) assert.equal(pages.includes(p), false, p);
  for (const p of ['bad/index.html', 'uses-part/index.html', 'docs/index.html']) assert.equal(outPaths(run).includes(p), false, p);
  for (const f of ['src/bad.html', 'src/_parts/broken.html', 'src/docs/layout.html']) {
    assert.deepEqual(run.result.diagnostics.filter((d) => d.locations.some((l) => l.file === f)), [], f);
  }
  assert.equal(run.result.diagnostics.some((d) => d.ruleId === 'kumito/internal'), false);
});

test('REQ-001: emitSite and composeSite do no file-system access', async () => {
  const { config, name, site } = await resolved(join(REPO, 'test', 'fixtures', 'emit-basepath'));
  const restore: (() => void)[] = [];
  const calls: string[] = [];
  for (const target of [fs, fs.promises] as Record<string, unknown>[]) {
    for (const key of Object.keys(target)) {
      const original = target[key];
      if (typeof original !== 'function' || /^[A-Z]/.test(key)) continue;
      try {
        target[key] = (...args: unknown[]) => { calls.push(key); throw new Error(`fs.${key} called`); };
        restore.push(() => { target[key] = original; });
      } catch { /* read-only binding */ }
    }
  }
  syncBuiltinESMExports();
  let emitted;
  let composed;
  try {
    emitted = emitSite(config, name, site, DEFAULT_HEAD);
    composed = composeSite(config, name, site);
  } finally {
    for (const r of restore) r();
    syncBuiltinESMExports();
  }
  assert.deepEqual(calls, []);
  assert.equal(emitted.diagnostics.some((d) => d.stage === 'runtime'), false, summarize(emitted.diagnostics));
  assert.ok(emitted.files.length > 0);
  assert.ok(composed.pages.length > 0);
});

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));
}

test('REQ-001: src/compose and src/emit import no I/O module and touch no process stream, exit or signal', () => {
  const files = [...sources(join(REPO, 'src', 'compose')), ...sources(join(REPO, 'src', 'emit'))];
  assert.ok(files.length >= 12, summarize(files));
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const mod of ['fs', 'fs/promises', 'net', 'http', 'https', 'child_process', 'dgram', 'tls']) {
      assert.equal(new RegExp(`from\\s+['"](node:)?${mod}['"]|import\\(\\s*['"](node:)?${mod}['"]`).test(text), false, `${file} imports ${mod}`);
    }
    for (const forbidden of ['process.stdout', 'process.stderr', 'process.exit', 'process.on(', 'console.']) {
      assert.equal(text.includes(forbidden), false, `${file} uses ${forbidden}`);
    }
    for (const dep of ['/session/', '/check/', '/dev/', '/cli']) {
      assert.equal(new RegExp(`from\\s+['"][./]+${dep.replace(/\//g, '\\/')}`).test(text), false, `${file} imports ${dep}`);
    }
  }
});

test('REQ-001: two calls give byte-equal files and equal diagnostics and pages', async () => {
  for (const name of ['emit-links', 'emit-basepath', 'emit-redirects', 'compose-syntax']) {
    const a = await runFixture(name);
    const b = await runFixture(name);
    assert.deepEqual(a.result.diagnostics, b.result.diagnostics, name);
    assert.deepEqual(a.result.pages, b.result.pages, name);
    assert.deepEqual(outPaths(a), outPaths(b), name);
    for (let i = 0; i < a.result.files.length; i += 1) assert.deepEqual(Buffer.from(a.result.files[i]!.bytes), Buffer.from(b.result.files[i]!.bytes), a.result.files[i]!.path);
  }
});

test('REQ-001: emitSite returns composeSite pages and diagnostics unchanged', async () => {
  for (const name of FIXTURE_NAMES) {
    const { config, name: configName, site } = await resolved(join(REPO, 'test', 'fixtures', name));
    const composed = composeSite(config, configName, site);
    const emitted = emitSite(config, configName, site, DEFAULT_HEAD);
    assert.deepEqual(emitted.pages, composed.pages, name);
    assert.deepEqual(emitted.diagnostics, composed.diagnostics, name);
    assert.equal(emitted.spans.length, emitted.pages.length, name);
  }
});

test('REQ-001: inputs are not mutated', async () => {
  const { config, name, site } = await resolved(join(REPO, 'test', 'fixtures', 'emit-basepath'));
  const before = JSON.stringify({ config, files: site.files.map((f) => ({ ...f, bytes: [...f.bytes] })) });
  emitSite(config, name, site, DEFAULT_HEAD);
  assert.equal(JSON.stringify({ config, files: site.files.map((f) => ({ ...f, bytes: [...f.bytes] })) }), before);
});

test('REQ-001: every diagnostic over every fixture is a U3 rule with severity error and the catalog stage', async () => {
  for (const name of FIXTURE_NAMES) {
    const run = await runFixture(name);
    for (const d of run.result.diagnostics) assertU3Shape(d, name);
    assert.ok(run.result.diagnostics.every((d) => (U3_RULES as readonly string[]).includes(d.ruleId)), name);
  }
});

test('REQ-001: a page with every rule satisfied composes with no diagnostic', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  assert.deepEqual(run.result.diagnostics, []);
  assert.deepEqual(outPaths(run), ['index.html', 'sitemap.xml']);
});
