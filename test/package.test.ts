/*
 * TEST-1 (SPEC-1): the npm package and its executable. REQ-001.
 *
 * The build and `npm pack` run in a scratch copy (package.json, tsconfigs, src/,
 * schema/, catalog/, linked node_modules), never in the repository.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { PKG_VERSION, REPO, childEnv } from './helpers/layout.ts';

// `npm` is a .cmd shim on win32, which spawnSync can run only through a shell.
const npm = (args: string[], cwd: string) =>
  spawnSync('npm', args, { cwd, encoding: 'utf8', shell: process.platform === 'win32', env: childEnv(), timeout: 300_000 });

const pkg = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8'));

describe('TEST-1: package.json, the build output and the pack contents', () => {
  let dir = '';
  let packed: string[] = [];

  before(() => {
    dir = mkdtempSync(join(tmpdir(), 'kumito-pack-'));
    for (const file of ['package.json', 'tsconfig.json', 'tsconfig.build.json']) cpSync(join(REPO, file), join(dir, file));
    for (const sub of ['src', 'schema', 'catalog']) cpSync(join(REPO, sub), join(dir, sub), { recursive: true });
    symlinkSync(join(REPO, 'node_modules'), join(dir, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
    const build = npm(['run', 'build'], dir);
    assert.equal(build.status, 0, `npm run build: ${(build.stdout + build.stderr).slice(0, 2000)}`);
    const pack = npm(['pack', '--dry-run', '--json', '--ignore-scripts'], dir);
    assert.equal(pack.status, 0, `npm pack: ${pack.stderr.slice(0, 2000)}`);
    const listing = JSON.parse(pack.stdout);
    packed = listing[0].files.map((f: { path: string }) => f.path.replaceAll('\\', '/'));
  });

  after(() => {
    if (dir !== '') rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  test('bin.kumito is ./dist/cli.js and engines.node is >=24.15', () => {
    assert.equal(pkg.name, 'kumito');
    assert.deepEqual(pkg.bin, { kumito: './dist/cli.js' });
    assert.equal(pkg.engines.node, '>=24.15');
    assert.equal(pkg.type, 'module');
  });

  test('the pack contains package.json, dist/cli.js, the config modules and the Schema', () => {
    for (const file of ['package.json', 'dist/cli.js', 'dist/types.js', 'dist/config/load.js', 'dist/config/validate.js', 'dist/config/jsonc.js', 'dist/config/diagnostics.js', 'dist/config/position.js', 'dist/config/handoff.js', 'schema/kumito.config.schema.json']) {
      if (!packed.includes(file)) assert.fail(`${file} missing from ${packed.filter((p) => !p.startsWith('catalog/')).join(', ').slice(0, 1000)}`);
    }
    assert.ok(!packed.some((p) => p.startsWith('src/') || p.startsWith('test/')), 'no sources or tests');
  });

  test('dist/cli.js starts with the node shebang and is ESM', () => {
    const cli = readFileSync(join(dir, 'dist', 'cli.js'), 'utf8');
    assert.ok(cli.startsWith('#!/usr/bin/env node\n'), JSON.stringify(cli.slice(0, 40)));
    assert.match(cli, /^export /m, 'ES module exports');
    assert.doesNotMatch(cli, /from '\.[^']*\.ts'/, 'relative imports were rewritten to .js');
  });

  test('src/cli.ts itself starts with the shebang', () => {
    assert.ok(readFileSync(join(REPO, 'src', 'cli.ts'), 'utf8').startsWith('#!/usr/bin/env node\n'));
  });

  test('node dist/cli.js --version prints the package.json version', () => {
    const r = spawnSync(process.execPath, [join(dir, 'dist', 'cli.js'), '--version'], { cwd: dir, encoding: 'utf8', env: childEnv() });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, `${PKG_VERSION}\n`);
    assert.equal(r.stderr, '');
  });

  test('node dist/cli.js --help prints usage and exits 0', () => {
    const r = spawnSync(process.execPath, [join(dir, 'dist', 'cli.js'), '--help'], { cwd: dir, encoding: 'utf8', env: childEnv() });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /check/);
  });

  test('the shipped Schema parses as JSON, declares draft 2020-12 and is a closed object', () => {
    const schema = JSON.parse(readFileSync(join(dir, 'schema', 'kumito.config.schema.json'), 'utf8'));
    assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
    assert.equal(schema.type, 'object');
    assert.equal(schema.additionalProperties, false);
  });

  test('--version and the report version come from package.json at run time (no hard-coded version)', () => {
    const copy = mkdtempSync(join(tmpdir(), 'kumito-version-'));
    try {
      cpSync(join(dir, 'dist'), join(copy, 'dist'), { recursive: true });
      const changed = { ...JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')), version: '9.8.7-test.1' };
      writeFileSync(join(copy, 'package.json'), JSON.stringify(changed, null, 2));
      symlinkSync(join(REPO, 'node_modules'), join(copy, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
      const version = spawnSync(process.execPath, [join(copy, 'dist', 'cli.js'), '--version'], { cwd: copy, encoding: 'utf8', env: childEnv() });
      assert.equal(version.status, 0, version.stderr);
      assert.equal(version.stdout, '9.8.7-test.1\n');
      const report = spawnSync(process.execPath, [join(copy, 'dist', 'cli.js'), 'check', '--format', 'json'], { cwd: copy, encoding: 'utf8', env: childEnv() });
      assert.equal(report.status, 2, 'no config in that directory');
      assert.equal(JSON.parse(report.stdout).version, '9.8.7-test.1');
    } finally {
      rmSync(copy, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  });
});
