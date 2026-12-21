/*
 * TEST-19 (SPEC-23, SPEC-24): the title template and meta merging.
 * Fixture `compose-merge` plus scratch-tree edges.
 */

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { summarize } from './helpers/assert.ts';
import { assertU3Shape, at, atFile, fileText, headOf, ofRule, runFixture, runTree, wholeFile, type Run } from './helpers/compose.ts';
import { FIXTURES } from './helpers/layout.ts';

const ROOT = join(FIXTURES, 'compose-merge');

let cached: Promise<Run> | undefined;
function fixture(): Promise<Run> {
  cached ??= runFixture('compose-merge');
  return cached;
}

function composed(run: Run, page: string): string {
  const found = run.result.pages.find((p) => p.page === page);
  if (!found) assert.fail(`no ComposedPage for ${page}: ${summarize(run.result.pages.map((p) => p.page))}`);
  return found.html;
}

function layoutWith(title: string, headExtra = ''): string {
  return `<!doctype html>\n<html lang="en">\n<head>\n<title>${title}</title>\n${headExtra}</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n`;
}

test('TEST-19: template "%s | Kumito" and page title "Install" give <title>Install | Kumito</title>', async () => {
  const run = await fixture();
  assert.match(composed(run, 'index.html'), /<title>Install \| Kumito<\/title>/);
  assert.match(fileText(run, 'index.html'), /<title>Install \| Kumito<\/title>/);
});

test('TEST-19: two %s in the outer layout title is core/title-template at the title, actual 2, expected = 1', async () => {
  const run = await fixture();
  const found = ofRule(run.result.diagnostics, 'core/title-template');
  assert.equal(found.length, 1, summarize(run.result.diagnostics));
  const d = found[0]!;
  assertU3Shape(d, 'title-template');
  assert.deepEqual(d.locations, [atFile(ROOT, '(two)/layout.html', '<title>')]);
  assert.equal(d.actual, '2');
  assert.equal(d.expected, '= 1');
});

test('TEST-19: the page description replaces the layout value in place, page-only robots follows the last layout meta, og:type is replaced', async () => {
  const run = await fixture();
  assert.equal(
    headOf(composed(run, 'index.html')),
    '<head>\n<title>Install | Kumito</title>\n<meta property="og:type" content="article">\n<meta name="description" content="Install Kumito"><meta name="robots" content="noindex">\n</head>',
  );
});

test('TEST-19: the composed page is the layout with the page body in the slot', async () => {
  const run = await fixture();
  assert.equal(
    composed(run, 'index.html'),
    '<!DOCTYPE html><html lang="en"><head>\n<title>Install | Kumito</title>\n<meta property="og:type" content="article">\n<meta name="description" content="Install Kumito"><meta name="robots" content="noindex">\n</head>\n<body>\n\n\n\n\n<p>Install</p>\n\n\n\n</body></html>',
  );
});

test('TEST-19: only core/title-template fires on the fixture', async () => {
  const run = await fixture();
  assert.deepEqual(run.result.diagnostics.map((d) => d.ruleId), ['core/title-template']);
});

// ---------------------------------------------------------------- edges

test('SPEC-23 edge: %%s contains one %s and gives "%" + title', async (t) => {
  const run = await runTree(t, { 'layout.html': layoutWith('%%s'), 'index.html': '<title>Install</title>\n<p>x</p>\n' });
  assert.equal(ofRule(run.result.diagnostics, 'core/title-template').length, 0, summarize(run.result.diagnostics));
  assert.match(fileText(run, 'index.html'), /<title>%Install<\/title>/);
});

test('SPEC-23 edge: "Site" (no %s) is core/title-template with actual 0', async (t) => {
  const layout = layoutWith('Site');
  const run = await runTree(t, { 'layout.html': layout, 'index.html': '<title>Install</title>\n<p>x</p>\n' });
  const found = ofRule(run.result.diagnostics, 'core/title-template');
  assert.deepEqual(found.map((d) => [d.locations, d.actual, d.expected]), [[[at('layout.html', layout, '<title>')], '0', '= 1']]);
});

test('SPEC-23 edge: no title in the outer head is core/title-template at the file; a second title is [that, first]', async (t) => {
  const none = '<!doctype html>\n<html lang="en">\n<head><meta name="viewport" content="width=device-width"></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n';
  const run = await runTree(t, { 'layout.html': none, 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/title-template').map((d) => [d.locations, d.actual]), [[[wholeFile('layout.html')], null]]);

  const two = layoutWith('%s', '<title>%s</title>\n');
  const run2 = await runTree(t, { 'layout.html': two, 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  assert.deepEqual(ofRule(run2.result.diagnostics, 'core/title-template').map((d) => d.locations), [[at('layout.html', two, '<title>', 1), at('layout.html', two, '<title>', 0)]]);
});

test('SPEC-23 edge: character references in the template title are decoded before counting %s', async (t) => {
  const run = await runTree(t, { 'layout.html': layoutWith('&#37;s &amp; Co'), 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  assert.equal(ofRule(run.result.diagnostics, 'core/title-template').length, 0, summarize(run.result.diagnostics));
  assert.match(fileText(run, 'index.html'), /<title>Home &amp; Co<\/title>/);
});

test('SPEC-23 edge: replacement patterns in the page title stay literal', async (t) => {
  const run = await runTree(t, { 'layout.html': layoutWith('%s | Site'), 'index.html': "<title>$&amp; $$ $' $`</title>\n<p>x</p>\n" });
  assert.match(fileText(run, 'index.html'), /<title>\$&amp; \$\$ \$' \$` \| Site<\/title>/);
});

test('SPEC-23 edge: the title string is trimmed and collapsed before it enters the template', async (t) => {
  const run = await runTree(t, { 'layout.html': layoutWith('[%s]'), 'index.html': '<title>\n  Two\t\twords  \n</title>\n<p>x</p>\n' });
  assert.match(fileText(run, 'index.html'), /<title>\[Two words\]<\/title>/);
});

test('SPEC-23 edge: an inner layout has no head, so the outer layout template applies', async (t) => {
  const run = await runTree(t, {
    'layout.html': layoutWith('%s - Outer'),
    'docs/layout.html': '<section class="docs"><kumito-slot></kumito-slot></section>\n',
    'docs/index.html': '<title>Docs</title>\n<p>docs</p>\n',
  });
  const html = fileText(run, 'docs/index.html');
  assert.match(html, /<title>Docs - Outer<\/title>/);
  assert.match(html, /<section class="docs">\n<p>docs<\/p>\n<\/section>/);
});

test('SPEC-24 edge: page-only metas go right after the title when the layout head has no meta, in page order', async (t) => {
  const run = await runTree(t, {
    'layout.html': layoutWith('%s'),
    'index.html': '<title>Home</title>\n<meta name="robots" content="noindex">\n<meta name="author" content="A">\n<p>x</p>\n',
  });
  const html = run.result.pages.find((p) => p.page === 'index.html')!.html;
  assert.equal(headOf(html), '<head>\n<title>Home</title><meta name="robots" content="noindex"><meta name="author" content="A">\n</head>');
});

test('SPEC-24 edge: a meta name key is matched ASCII case-insensitively against the layout default', async (t) => {
  const run = await runTree(t, {
    'layout.html': layoutWith('%s', '<meta name="Description" content="Layout">\n'),
    'index.html': '<title>Home</title>\n<meta name="description" content="Page">\n<p>x</p>\n',
  });
  const head = headOf(run.result.pages.find((p) => p.page === 'index.html')!.html);
  assert.equal(head, '<head>\n<title>Home</title>\n<meta name="Description" content="Page">\n</head>');
});

test('SPEC-24 edge: layout defaults stay when the page has no meta with that key', async (t) => {
  const run = await runTree(t, {
    'layout.html': layoutWith('%s', '<meta name="description" content="Layout">\n<meta property="og:type" content="website">\n'),
    'index.html': '<title>Home</title>\n<p>x</p>\n',
  });
  const head = headOf(run.result.pages.find((p) => p.page === 'index.html')!.html);
  assert.equal(head, '<head>\n<title>Home</title>\n<meta name="description" content="Layout">\n<meta property="og:type" content="website">\n</head>');
});

// ---------------------------------------------------------------- tests review T4: only direct head metas are defaults

test('SPEC-24 edge: metas inside template/noscript in the outer head are neither defaults nor the insertion anchor', async (t) => {
  const head = '<template><meta name="description" content="T"></template>\n<noscript><meta name="robots" content="index"></noscript>\n<meta property="og:type" content="website">\n<template><meta name="author" content="TA"></template>\n';
  const run = await runTree(t, {
    'layout.html': layoutWith('%s', head),
    'index.html': '<title>Home</title>\n<meta name="description" content="Page">\n<meta name="robots" content="noindex">\n<meta property="og:type" content="article">\n<p>x</p>\n',
  });
  const html = run.result.pages.find((p) => p.page === 'index.html')!.html;
  assert.equal(
    headOf(html),
    '<head>\n<title>Home</title>\n<template><meta name="description" content="T"></template>\n<noscript><meta name="robots" content="index"></noscript>\n<meta property="og:type" content="article"><meta name="description" content="Page"><meta name="robots" content="noindex">\n<template><meta name="author" content="TA"></template>\n</head>',
  );
  assert.equal(fileText(run, 'index.html').includes('<template><meta name="description" content="T"></template>'), true, 'the nested meta keeps its content in the output');
});

test('SPEC-24 edge: with no direct meta in the outer head, page metas go right after the title, never into noscript or template', async (t) => {
  const head = '<noscript><meta name="description" content="N"></noscript>\n<template><meta property="og:type" content="website"></template>\n';
  const run = await runTree(t, {
    'layout.html': layoutWith('%s', head),
    'index.html': '<title>Home</title>\n<meta name="description" content="Page">\n<meta property="og:type" content="article">\n<p>x</p>\n',
  });
  const html = run.result.pages.find((p) => p.page === 'index.html')!.html;
  assert.equal(
    headOf(html),
    '<head>\n<title>Home</title><meta name="description" content="Page"><meta property="og:type" content="article">\n<noscript><meta name="description" content="N"></noscript>\n<template><meta property="og:type" content="website"></template>\n</head>',
  );
});
