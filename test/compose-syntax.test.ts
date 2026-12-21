/*
 * TEST-17 (SPEC-21): composition syntax — slots, includes, cycles, and no `kumito-`
 * element left in any output. Fixture `compose-syntax` plus scratch-tree edges.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { summarize } from './helpers/assert.ts';
import {
  assertU3Shape,
  at,
  atFile,
  fileText,
  ofRule,
  outPaths,
  runFixture,
  runTree,
  wholeFile,
  type Run,
} from './helpers/compose.ts';
import { FIXTURES } from './helpers/layout.ts';

const ROOT = join(FIXTURES, 'compose-syntax');
const INDEX = readFileSync(join(ROOT, 'src', 'index.html'), 'utf8');

let cached: Promise<Run> | undefined;
function fixture(): Promise<Run> {
  cached ??= runFixture('compose-syntax');
  return cached;
}

test('TEST-17: zero slots in a layout is core/slot-count at the file, actual 0, expected = 1', async () => {
  const run = await fixture();
  const found = ofRule(run.result.diagnostics, 'core/slot-count').filter((d) => d.locations[0]?.file === 'src/zero/layout.html');
  assert.equal(found.length, 1, summarize(run.result.diagnostics));
  const d = found[0]!;
  assertU3Shape(d, 'zero slots');
  assert.deepEqual(d.locations, [wholeFile('zero/layout.html')]);
  assert.equal(d.actual, '0');
  assert.equal(d.expected, '= 1');
});

test('TEST-17: two slots in a layout is one core/slot-count at the second slot, then the first; actual 2', async () => {
  const run = await fixture();
  const found = ofRule(run.result.diagnostics, 'core/slot-count').filter((d) => d.locations[0]?.file === 'src/two/layout.html');
  assert.equal(found.length, 1, summarize(run.result.diagnostics));
  const d = found[0]!;
  assertU3Shape(d, 'two slots');
  assert.deepEqual(d.locations, [
    atFile(ROOT, 'two/layout.html', '<kumito-slot>', 1),
    atFile(ROOT, 'two/layout.html', '<kumito-slot>', 0),
  ]);
  assert.equal(d.actual, '2');
  assert.equal(d.expected, '= 1');
});

test('TEST-17: exactly one slot in the root layout gives no core/slot-count', async () => {
  const run = await fixture();
  const all = ofRule(run.result.diagnostics, 'core/slot-count');
  assert.equal(all.length, 2, summarize(all));
  assert.ok(all.every((d) => d.locations[0]?.file !== 'src/layout.html'));
});

test('TEST-17: include without src, include with class, comment child, kumito-slot in a page and kumito-foo are core/include-syntax at their start tags', async () => {
  const run = await fixture();
  const found = ofRule(run.result.diagnostics, 'core/include-syntax');
  for (const d of found) assertU3Shape(d, 'include-syntax');
  assert.deepEqual(found.map((d) => d.locations), [
    [at('index.html', INDEX, '<kumito-include>')],
    [at('index.html', INDEX, '<kumito-include src="card" class="x">')],
    [at('index.html', INDEX, '<kumito-include src="card">', 0)],
    [at('index.html', INDEX, '<kumito-slot>')],
    [at('index.html', INDEX, '<kumito-foo>')],
  ]);
  for (const d of found) {
    assert.equal(d.actual, null);
    assert.equal(d.expected, null);
  }
});

test('TEST-17: a nonexistent part and src="../a" are core/include-missing at the include', async () => {
  const run = await fixture();
  const found = ofRule(run.result.diagnostics, 'core/include-missing');
  for (const d of found) assertU3Shape(d, 'include-missing');
  assert.deepEqual(found.map((d) => d.locations), [
    [at('index.html', INDEX, '<kumito-include src="nope">')],
    [at('index.html', INDEX, '<kumito-include src="../a">')],
  ]);
});

test('TEST-17: A -> B -> A is one core/include-cycle naming the path, located at the closing include then the call chain', async () => {
  const run = await fixture();
  const found = ofRule(run.result.diagnostics, 'core/include-cycle');
  assert.equal(found.length, 1, summarize(run.result.diagnostics));
  const d = found[0]!;
  assertU3Shape(d, 'include-cycle');
  assert.ok(d.message.includes('a -> b -> a'), `message must contain the cycle path: ${d.message}`);
  assert.deepEqual(d.locations, [
    atFile(ROOT, '_parts/b.html', '<kumito-include src="a">'),
    atFile(ROOT, '_parts/a.html', '<kumito-include src="b">'),
    at('index.html', INDEX, '<kumito-include src="a">'),
  ]);
});

test('TEST-17: no other U3 rule fires on the fixture', async () => {
  const run = await fixture();
  const rules = new Set(run.result.diagnostics.map((d) => d.ruleId));
  assert.deepEqual([...rules].sort(), ['core/include-cycle', 'core/include-missing', 'core/include-syntax', 'core/slot-count']);
});

test('TEST-17: a correct nested composition leaves no kumito- element; each card holds its icon', async () => {
  const run = await fixture();
  const ok = fileText(run, 'ok/index.html');
  assert.doesNotMatch(ok, /kumito-/i);
  const cards = ok.match(/<div class="card"><i class="icon"><\/i>\n<\/div>/g) ?? [];
  assert.equal(cards.length, 2, ok);
  const composed = run.result.pages.find((p) => p.page === 'ok.html');
  assert.ok(composed, 'ok.html has a ComposedPage');
  assert.doesNotMatch(composed.html, /kumito-/i);
  assert.equal((composed.html.match(/class="card"/g) ?? []).length, 2);
});

test('TEST-17: no output HTML file and no ComposedPage contains a kumito- element', async () => {
  const run = await fixture();
  for (const path of outPaths(run).filter((p) => p.endsWith('.html'))) {
    assert.doesNotMatch(fileText(run, path), /<kumito-/i, path);
  }
  for (const page of run.result.pages) assert.doesNotMatch(page.html, /<kumito-/i, page.page);
});

test('TEST-17: a page under a layout with zero slots has no ComposedPage and no output', async () => {
  const run = await fixture();
  assert.equal(run.result.pages.some((p) => p.page === 'zero/index.html'), false);
  assert.equal(outPaths(run).includes('zero/index.html'), false);
  assert.ok(run.result.pages.some((p) => p.page === 'two/index.html'), 'a layout with two slots still composes');
});

test('TEST-17: a layout with two slots fills only the first one', async () => {
  const run = await fixture();
  const html = fileText(run, 'two/index.html');
  assert.match(html, /<div class="two">\n<p>two<\/p>\n<\/div>/);
  assert.equal((html.match(/<p>two<\/p>/g) ?? []).length, 1);
});

// ---------------------------------------------------------------- edges

test('SPEC-21 edge: a part that includes itself is core/include-cycle "a -> a"', async (t) => {
  const page = '<title>Self</title>\n<kumito-include src="a"></kumito-include>\n';
  const part = '<p>a</p>\n<kumito-include src="a"></kumito-include>\n';
  const run = await runTree(t, { 'index.html': page, '_parts/a.html': part });
  const found = ofRule(run.result.diagnostics, 'core/include-cycle');
  assert.equal(found.length, 1, summarize(run.result.diagnostics));
  assert.ok(found[0]!.message.includes('a -> a'), found[0]!.message);
  assert.deepEqual(found[0]!.locations, [at('_parts/a.html', part, '<kumito-include src="a">'), at('index.html', page, '<kumito-include src="a">')]);
  assert.match(fileText(run, 'index.html'), /<p>a<\/p>/);
});

test('SPEC-21 edge: src="" is core/include-missing and not core/include-syntax', async (t) => {
  const page = '<title>Empty</title>\n<kumito-include src=""></kumito-include>\n';
  const run = await runTree(t, { 'index.html': page });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/include-missing').map((d) => d.locations), [[at('index.html', page, '<kumito-include src="">')]]);
  assert.equal(ofRule(run.result.diagnostics, 'core/include-syntax').length, 0);
});

test('SPEC-21 edge: a rooted, an extension and an uppercase src are core/include-missing even when the part exists', async (t) => {
  const page = '<title>Forms</title>\n<kumito-include src="/nav"></kumito-include>\n<kumito-include src="nav.html"></kumito-include>\n<kumito-include src="Nav"></kumito-include>\n<kumito-include src=" nav"></kumito-include>\n<kumito-include src="nav/"></kumito-include>\n';
  const run = await runTree(t, { 'index.html': page, '_parts/nav.html': '<nav>n</nav>\n' });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/include-missing').map((d) => d.locations[0]), [
    at('index.html', page, '<kumito-include src="/nav">'),
    at('index.html', page, '<kumito-include src="nav.html">'),
    at('index.html', page, '<kumito-include src="Nav">'),
    at('index.html', page, '<kumito-include src=" nav">'),
    at('index.html', page, '<kumito-include src="nav/">'),
  ]);
  assert.doesNotMatch(fileText(run, 'index.html'), /<nav>/);
});

test('SPEC-21 edge: a nested part path nav/main resolves to _parts/nav/main.html', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>Nested</title>\n<kumito-include src="nav/main"></kumito-include>\n',
    '_parts/nav/main.html': '<nav class="main">m</nav>\n',
  });
  assert.equal(ofRule(run.result.diagnostics, 'core/include-missing').length, 0, summarize(run.result.diagnostics));
  assert.match(fileText(run, 'index.html'), /<nav class="main">m<\/nav>/);
});

test('SPEC-21 edge: the same part side by side and nested twice is not a cycle', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>Twice</title>\n<kumito-include src="a"></kumito-include><kumito-include src="a"></kumito-include>\n',
    '_parts/a.html': '<b>a</b><kumito-include src="b"></kumito-include>',
    '_parts/b.html': '<i>b</i>',
  });
  assert.equal(ofRule(run.result.diagnostics, 'core/include-cycle').length, 0, summarize(run.result.diagnostics));
  assert.match(fileText(run, 'index.html'), /<b>a<\/b><i>b<\/i><b>a<\/b><i>b<\/i>/);
});

test('SPEC-21 edge: an include inside template content is expanded', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>Tpl</title>\n<template><kumito-include src="a"></kumito-include></template>\n',
    '_parts/a.html': '<b>in template</b>',
  });
  const html = fileText(run, 'index.html');
  assert.match(html, /<template><b>in template<\/b><\/template>/);
  assert.doesNotMatch(html, /kumito-/);
});

test('SPEC-21 edge: includes in a layout and in a part expand, and a part may include another part', async (t) => {
  const run = await runTree(t, {
    'layout.html': '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n<kumito-include src="header"></kumito-include>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n',
    'index.html': '<title>Home</title>\n<p>body</p>\n',
    '_parts/header.html': '<header><kumito-include src="logo"></kumito-include></header>',
    '_parts/logo.html': '<span>logo</span>',
  });
  assert.deepEqual(run.result.diagnostics, []);
  assert.match(fileText(run, 'index.html'), /<header><span>logo<\/span><\/header>\n\n<p>body<\/p>/);
});

test('SPEC-21 edge: one missing include in a layout reached by two pages is reported once', async (t) => {
  const layout = '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n<kumito-include src="gone"></kumito-include>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n';
  const run = await runTree(t, {
    'layout.html': layout,
    'index.html': '<title>Home</title>\n<p>1</p>\n',
    'b.html': '<title>B</title>\n<p>2</p>\n',
  });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/include-missing').map((d) => d.locations), [[at('layout.html', layout, '<kumito-include src="gone">')]]);
});

test('SPEC-21 edge: a missing include inside a part reached from two pages is reported once per distinct call chain', async (t) => {
  const part = '<kumito-include src="gone"></kumito-include>\n';
  const a = '<title>A</title>\n<kumito-include src="w"></kumito-include>\n';
  const b = '<title>B</title>\n<kumito-include src="w"></kumito-include>\n';
  const run = await runTree(t, { 'index.html': a, 'b.html': b, '_parts/w.html': part });
  // Composed-stage diagnostics come in page order (site.files: b.html before index.html).
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/include-missing').map((d) => d.locations), [
    [at('_parts/w.html', part, '<kumito-include src="gone">'), at('b.html', b, '<kumito-include src="w">')],
    [at('_parts/w.html', part, '<kumito-include src="gone">'), at('index.html', a, '<kumito-include src="w">')],
  ]);
});

test('SPEC-21 edge: kumito- element names are matched ASCII case-insensitively', async (t) => {
  const page = '<title>Case</title>\n<KUMITO-FOO></KUMITO-FOO>\n<Kumito-Include src="a" CLASS="x"></Kumito-Include>\n';
  const run = await runTree(t, { 'index.html': page, '_parts/a.html': '<b>a</b>' });
  assert.equal(ofRule(run.result.diagnostics, 'core/include-syntax').length, 2, summarize(run.result.diagnostics));
  assert.doesNotMatch(fileText(run, 'index.html'), /kumito-/i);
});

test('SPEC-21 edge: a kumito-slot with an attribute or a non-whitespace child in a layout is core/include-syntax', async (t) => {
  const layout = '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n<kumito-slot id="x"></kumito-slot>\n</body>\n</html>\n';
  const run = await runTree(t, { 'layout.html': layout, 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/include-syntax').map((d) => d.locations), [[at('layout.html', layout, '<kumito-slot id="x">')]]);

  const inner = '<div><kumito-slot>text</kumito-slot></div>\n';
  const run2 = await runTree(t, { 'docs/layout.html': inner, 'docs/index.html': '<title>Docs</title>\n<p>x</p>\n' });
  assert.deepEqual(ofRule(run2.result.diagnostics, 'core/include-syntax').map((d) => d.locations), [[at('docs/layout.html', inner, '<kumito-slot>')]]);
});

test('SPEC-21 edge: whitespace-only children of an include are allowed; a kumito-slot in a part is core/include-syntax', async (t) => {
  const part = '<kumito-slot></kumito-slot>\n';
  const run = await runTree(t, {
    'index.html': '<title>Ws</title>\n<kumito-include src="a">\n  \t</kumito-include>\n',
    '_parts/a.html': part,
  });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/include-syntax').map((d) => d.locations), [[at('_parts/a.html', part, '<kumito-slot>')]]);
});

test('SPEC-21 edge: an element with several faults gives one core/include-syntax', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Many</title>\n<kumito-include class="a" id="b"><p>x</p></kumito-include>\n' });
  assert.equal(ofRule(run.result.diagnostics, 'core/include-syntax').length, 1, summarize(run.result.diagnostics));
});

test('SPEC-21 edge: an include of a part made of only a comment and text keeps them', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>C</title>\n<div><kumito-include src="c"></kumito-include></div>\n',
    '_parts/c.html': '<!-- part note -->plain text',
  });
  assert.match(fileText(run, 'index.html'), /<div><!-- part note -->plain text<\/div>/);
});
