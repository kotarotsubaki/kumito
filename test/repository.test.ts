import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const readJson = (path: string): any => JSON.parse(readFileSync(join(root, path), 'utf8'));
const pkg = readJson('package.json');
const meta = readJson('catalog/meta.json');

test('package: name, ESM, bin and engines (SPEC-1)', () => {
  assert.equal(pkg.name, 'kumito');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.engines.node, '>=24.15');
  assert.equal(typeof pkg.bin.kumito, 'string');
});

test('package: published files include the build output, the schema and the catalog', () => {
  for (const entry of ['dist', 'schema', 'catalog']) assert.ok(pkg.files.includes(entry), entry);
});

test('package: dependencies that influence verdicts are exact and equal to catalog/meta.json', () => {
  const pinned = Object.entries(meta.dependencies) as [string, string][];
  assert.equal(pinned.length, 8);
  for (const [name, version] of pinned) {
    assert.match(version, /^\d+\.\d+\.\d+$/, `${name} in meta.json`);
    assert.equal(pkg.dependencies[name], version, name);
  }
});

test('package: only exact versions, so the lockfile is the single source of resolution', () => {
  for (const group of ['dependencies', 'devDependencies']) {
    for (const [name, range] of Object.entries(pkg[group] as Record<string, string>)) {
      assert.match(range, /^\d+\.\d+\.\d+$/, `${group}.${name}`);
    }
  }
});

test('package: the packageManager pin is pnpm', () => {
  assert.match(pkg.packageManager, /^pnpm@\d+\.\d+\.\d+$/);
});

test('catalog: five category files and meta.json, each in schemaVersion 1 with sorted unique rule ids', () => {
  assert.deepEqual(readdirSync(join(root, 'catalog')).sort(), [
    'css.json', 'files.json', 'html.json', 'js.json', 'meta.json', 'other.json',
  ]);
  assert.equal(meta.schemaVersion, 1);
  for (const category of ['css', 'files', 'html', 'js', 'other']) {
    const file = readJson(`catalog/${category}.json`);
    assert.equal(file.schemaVersion, 1);
    assert.equal(file.category, category);
    const ids: string[] = file.rules.map((rule: { id: string }) => rule.id);
    assert.ok(ids.length > 0, category);
    assert.equal(new Set(ids).size, ids.length, `${category}: duplicate ids`);
    assert.deepEqual(ids, [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), `${category}: order`);
  }
});

test('catalog: no rule id is defined in two categories', () => {
  const seen = new Set<string>();
  for (const category of ['css', 'files', 'html', 'js', 'other']) {
    for (const rule of readJson(`catalog/${category}.json`).rules as { id: string }[]) {
      assert.ok(!seen.has(rule.id), rule.id);
      seen.add(rule.id);
    }
  }
});
