/*
 * TEST-18 (SPEC-22): page fragments, the head region, forbidden metas and titles.
 * Fixture `compose-fragment` plus scratch-tree edges.
 */

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { summarize } from './helpers/assert.ts';
import { assertU3Shape, atFile, at, fileText, ofRule, runFixture, runTree, wholeFile, type Run } from './helpers/compose.ts';
import { FIXTURES } from './helpers/layout.ts';

const ROOT = join(FIXTURES, 'compose-fragment');

let cached: Promise<Run> | undefined;
function fixture(): Promise<Run> {
  cached ??= runFixture('compose-fragment');
  return cached;
}

function inFile(run: Run, id: string, path: string) {
  return ofRule(run.result.diagnostics, id).filter((d) => d.locations[0]?.file === `src/${path}`);
}

test('TEST-18: <body> in a page is core/page-document at the start tag', async () => {
  const run = await fixture();
  const found = inFile(run, 'core/page-document', 'body-tag.html');
  assert.equal(found.length, 1, summarize(run.result.diagnostics));
  assertU3Shape(found[0]!, 'page-document');
  assert.deepEqual(found[0]!.locations, [atFile(ROOT, 'body-tag.html', '<body>')]);
  assert.equal(ofRule(run.result.diagnostics, 'core/page-document').length, 1);
});

test('TEST-18: a <title> after the body content is core/head-position', async () => {
  const run = await fixture();
  const found = inFile(run, 'core/head-position', 'late-title.html');
  assert.equal(found.length, 1, summarize(run.result.diagnostics));
  assertU3Shape(found[0]!, 'head-position');
  assert.deepEqual(found[0]!.locations, [atFile(ROOT, 'late-title.html', '<title>')]);
  assert.equal(ofRule(run.result.diagnostics, 'core/head-position').length, 1);
});

test('TEST-18: charset, viewport and og:url in a page head region are core/forbidden-meta only', async () => {
  const run = await fixture();
  const found = inFile(run, 'core/forbidden-meta', 'forbidden-meta.html');
  for (const d of found) assertU3Shape(d, 'forbidden-meta');
  assert.deepEqual(found.map((d) => d.locations), [
    [atFile(ROOT, 'forbidden-meta.html', '<meta charset="utf-8">')],
    [atFile(ROOT, 'forbidden-meta.html', '<meta name="viewport" content="width=device-width">')],
    [atFile(ROOT, 'forbidden-meta.html', '<meta property="og:url" content="https://example.com/x/">')],
  ]);
  assert.equal(ofRule(run.result.diagnostics, 'html/no-manual-generated-head').length, 0);
  assert.equal(ofRule(run.result.diagnostics, 'core/head-position').filter((d) => d.locations[0]?.file === 'src/forbidden-meta.html').length, 0);
});

test('TEST-18: <meta property="og:image"> in the head region is accepted', async () => {
  const run = await fixture();
  assert.deepEqual(run.result.diagnostics.filter((d) => d.locations[0]?.file === 'src/og-image.html'), []);
});

test('TEST-18: no title is core/missing-title at the file; <title> </title> is core/missing-title at the title', async () => {
  const run = await fixture();
  const none = inFile(run, 'core/missing-title', 'no-title.html');
  assert.equal(none.length, 1, summarize(run.result.diagnostics));
  assertU3Shape(none[0]!, 'missing-title');
  assert.deepEqual(none[0]!.locations, [wholeFile('no-title.html')]);
  const blank = inFile(run, 'core/missing-title', 'blank-title.html');
  assert.equal(blank.length, 1, summarize(run.result.diagnostics));
  assert.deepEqual(blank[0]!.locations, [atFile(ROOT, 'blank-title.html', '<title>')]);
  assert.equal(ofRule(run.result.diagnostics, 'core/missing-title').length, 2);
});

test('TEST-18: only the expected rules fire on the fixture', async () => {
  const run = await fixture();
  const counts: Record<string, number> = {};
  for (const d of run.result.diagnostics) counts[d.ruleId] = (counts[d.ruleId] ?? 0) + 1;
  assert.deepEqual(counts, { 'core/page-document': 1, 'core/head-position': 1, 'core/forbidden-meta': 3, 'core/missing-title': 2 });
});

test('TEST-18: head-region title and metas are taken out of the body of the composed page', async () => {
  const run = await fixture();
  const html = fileText(run, 'og-image/index.html');
  const body = html.slice(html.indexOf('<body>'));
  assert.doesNotMatch(body, /<title>|<meta/);
  assert.match(html, /<title>Og<\/title>/);
});

// ---------------------------------------------------------------- edges

test('SPEC-22 edge: a full document written in a page gives four core/page-document', async (t) => {
  const page = '<!doctype html>\n<html lang="en">\n<head><title>x</title></head>\n<body>\n<p>x</p>\n</body>\n</html>\n';
  const run = await runTree(t, { 'index.html': page });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/page-document').map((d) => d.locations), [
    [at('index.html', page, '<!doctype html>')],
    [at('index.html', page, '<html lang="en">')],
    [at('index.html', page, '<head>')],
    [at('index.html', page, '<body>')],
  ]);
});

test('SPEC-22 edge: <body> in a part and <HTML> in an error page are core/page-document; end tags alone are not', async (t) => {
  const part = '<body><nav></nav></body>\n';
  const err = '<title>Gone</title>\n<HTML>\n<p>gone</p>\n';
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n</body>\n</html>\n', '_parts/nav.html': part, '404.html': err });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/page-document').map((d) => d.locations), [
    [at('404.html', err, '<HTML>')],
    [at('_parts/nav.html', part, '<body>')],
  ]);
});

test('SPEC-22 edge: <title>&nbsp;</title> is not empty; ASCII whitespace inside a title collapses', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>&nbsp;</title>\n<p>x</p>\n',
    'b.html': '<title>\n  A \t\n  B  </title>\n<p>x</p>\n',
  });
  assert.equal(ofRule(run.result.diagnostics, 'core/missing-title').length, 0, summarize(run.result.diagnostics));
  assert.match(fileText(run, 'b/index.html'), /<title>A B<\/title>/);
  assert.match(fileText(run, 'index.html'), /<title>&nbsp;<\/title>/);
});

test('SPEC-22 edge: an SVG title is neither a page title nor head-position', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<svg viewBox="0 0 8 8"><title>Icon</title></svg>\n' });
  assert.deepEqual(run.result.diagnostics, []);
  const svgOnly = await runTree(t, { 'index.html': '<svg viewBox="0 0 8 8"><title>Icon</title></svg>\n' });
  assert.deepEqual(ofRule(svgOnly.result.diagnostics, 'core/missing-title').map((d) => d.locations), [[wholeFile('index.html')]]);
});

test('SPEC-22 edge: title and meta inside template, noscript or another element are core/head-position', async (t) => {
  const page = '<title>Home</title>\n<template><meta name="a" content="b"></template>\n<noscript><title>N</title></noscript>\n<div><meta name="c" content="d"></div>\n';
  const run = await runTree(t, { 'index.html': page });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/head-position').map((d) => d.locations), [
    [at('index.html', page, '<meta name="a" content="b">')],
    [at('index.html', page, '<title>', 1)],
    [at('index.html', page, '<meta name="c" content="d">')],
  ]);
});

test('SPEC-22 edge: comments and whitespace keep the head region open; non-whitespace text closes it', async (t) => {
  const open = '<!-- c -->\n<title>Home</title>\n<!-- d -->\n<meta name="description" content="x">\n<p>x</p>\n';
  const closed = '<title>Home</title>\nIntro text\n<meta name="a" content="b">\n';
  const run = await runTree(t, { 'index.html': open, 'b.html': closed });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/head-position').map((d) => d.locations), [[at('b.html', closed, '<meta name="a" content="b">')]]);
});

test('SPEC-22 edge: title and meta in a part and in an inner layout are core/head-position', async (t) => {
  const part = '<title>Nav</title>\n<nav></nav>\n';
  const inner = '<meta name="a" content="b">\n<div><kumito-slot></kumito-slot></div>\n';
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n', '_parts/nav.html': part, 'docs/layout.html': inner, 'docs/index.html': '<title>D</title>\n<p>d</p>\n' });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/head-position').map((d) => d.locations), [
    [at('_parts/nav.html', part, '<title>')],
    [at('docs/layout.html', inner, '<meta name="a" content="b">')],
  ]);
});

test('SPEC-22 edge: forbidden metas — no key, both name and property, no content, http-equiv, wrong-case og property, og:url', async (t) => {
  const page = [
    '<title>Home</title>',
    '<meta itemprop="x" content="y">',
    '<meta name="a" property="og:title" content="b">',
    '<meta name="d">',
    '<meta http-equiv="refresh" content="1">',
    '<meta property="OG:Title" content="x">',
    '<meta name="Referrer" content="no-referrer">',
    '<meta name="description" content="">',
    '<meta property="og:type" content="article">',
    '<meta property="og:description" content="d">',
    '<p>x</p>',
    '',
  ].join('\n');
  const run = await runTree(t, { 'index.html': page });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/forbidden-meta').map((d) => d.locations), [
    [at('index.html', page, '<meta itemprop="x" content="y">')],
    [at('index.html', page, '<meta name="a" property="og:title" content="b">')],
    [at('index.html', page, '<meta name="d">')],
    [at('index.html', page, '<meta http-equiv="refresh" content="1">')],
    [at('index.html', page, '<meta property="OG:Title" content="x">')],
    [at('index.html', page, '<meta name="Referrer" content="no-referrer">')],
  ]);
  assert.equal(ofRule(run.result.diagnostics, 'html/no-manual-generated-head').length, 0);
});

test('SPEC-22 edge: core/duplicate-meta folds name case and compares property exactly; name and property keys never collide', async (t) => {
  const page = [
    '<title>Home</title>',
    '<meta name="description" content="A">',
    '<meta name="Description" content="B">',
    '<meta property="og:title" content="A">',
    '<meta property="og:title" content="B">',
    '<meta name="og:type" content="A">',
    '<meta property="og:type" content="B">',
    '<p>x</p>',
    '',
  ].join('\n');
  const run = await runTree(t, { 'index.html': page });
  const found = ofRule(run.result.diagnostics, 'core/duplicate-meta');
  for (const d of found) assertU3Shape(d, 'duplicate-meta');
  assert.deepEqual(found.map((d) => d.locations), [
    [at('index.html', page, '<meta name="Description" content="B">'), at('index.html', page, '<meta name="description" content="A">')],
    [at('index.html', page, '<meta property="og:title" content="B">'), at('index.html', page, '<meta property="og:title" content="A">')],
  ]);
});

test('SPEC-22 edge: core/duplicate-meta counts metas outside the head region and metas other rules reject', async (t) => {
  const page = '<title>Home</title>\n<meta name="viewport" content="a">\n<p>x</p>\n<meta name="viewport" content="b">\n';
  const run = await runTree(t, { 'index.html': page });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/duplicate-meta').map((d) => d.locations), [
    [at('index.html', page, '<meta name="viewport" content="b">'), at('index.html', page, '<meta name="viewport" content="a">')],
  ]);
});

test('SPEC-22 edge: two or more titles give core/duplicate-title for each later title, located [that, first]', async (t) => {
  const page = '<title>One</title>\n<title>Two</title>\n<p>x</p>\n<title>Three</title>\n';
  const run = await runTree(t, { 'index.html': page });
  const found = ofRule(run.result.diagnostics, 'core/duplicate-title');
  for (const d of found) assertU3Shape(d, 'duplicate-title');
  assert.deepEqual(found.map((d) => d.locations), [
    [at('index.html', page, '<title>', 1), at('index.html', page, '<title>', 0)],
    [at('index.html', page, '<title>', 2), at('index.html', page, '<title>', 0)],
  ]);
});

test('SPEC-22 edge: an error page needs a title too', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n', '404.html': '<p>Not found</p>\n' });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/missing-title').map((d) => d.locations), [[wholeFile('404.html')]]);
});

test('SPEC-22 edge: positions count code points and only LF ends a line (CRLF source)', async (t) => {
  const page = '<title>😀 Home</title>\r\n<p>😀</p><title>Late</title>\r\n';
  const run = await runTree(t, { 'index.html': page });
  assert.deepEqual(ofRule(run.result.diagnostics, 'core/head-position').map((d) => d.locations), [
    [{ file: 'src/index.html', start: { line: 2, column: 9 }, end: { line: 2, column: 16 } }],
  ]);
});
