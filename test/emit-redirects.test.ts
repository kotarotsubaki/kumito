/*
 * TEST-23 (SPEC-29): sitemap.xml contents and order, redirect pages byte for byte, and
 * site/redirect-valid / site/redirect-chain. Fixtures `emit-redirects`,
 * `emit-redirect-relaxed`, `emit-redirect-external`, plus scratch-tree edges.
 *
 * U3 emits site/redirect-chain at every level; the level filter #6/U5 apply is
 * reproduced with the catalog levels (applyCatalogLevels).
 */

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../src/config/load.ts';
import { outcomeOf } from '../src/config/diagnostics.ts';
import { summarize } from './helpers/assert.ts';
import { applyCatalogLevels, assertU3Shape, fileText, ofRule, outPaths, runFixture, runTree, type Run } from './helpers/compose.ts';
import { FIXTURES } from './helpers/layout.ts';

const CONFIG_LOC = { file: 'kumito.config.jsonc', start: { line: 1, column: 1 }, end: { line: 1, column: 1 } };

function redirectHtml(n: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="${n}"><meta http-equiv="refresh" content="0; url=${n}"></head><body><p><a href="${n}">This page has moved.</a></p></body></html>`;
}

function sitemap(locs: string[]): string {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + locs.map((l) => `<url><loc>${l}</loc></url>\n`).join('') + '</urlset>\n';
}

let cached: Promise<Run> | undefined;
function fixture(): Promise<Run> {
  cached ??= runFixture('emit-redirects');
  return cached;
}

test('TEST-23: the sitemap has no error page, no redirect source, no noindex page, and is ordered by URL', async () => {
  const run = await fixture();
  assert.equal(fileText(run, 'sitemap.xml'), sitemap(['https://example.com/', 'https://example.com/b/', 'https://example.com/guide/']));
});

test('TEST-23: the redirect HTML matches byte for byte and has no trailing newline', async () => {
  const run = await fixture();
  assert.equal(fileText(run, 'old/index.html'), redirectHtml('https://example.com/b/'));
});

test('SPEC-29: one redirect page per source that is not a page URL; a chain points one step ahead', async () => {
  const run = await fixture();
  const redirects = outPaths(run).filter((p) => ['c1/', 'c2/', 'gone/', 'old/', 'x/', 'a/'].some((s) => p === `${s}index.html`));
  assert.deepEqual(redirects, ['a/index.html', 'c1/index.html', 'c2/index.html', 'gone/index.html', 'old/index.html', 'x/index.html']);
  assert.notEqual(fileText(run, 'a/index.html'), redirectHtml('https://example.com/b/'), '/a/ stays the page');
  assert.match(fileText(run, 'a/index.html'), /^<!DOCTYPE html>/);
  assert.equal(fileText(run, 'x/index.html'), redirectHtml('https://example.com/old/'));
  assert.equal(fileText(run, 'c1/index.html'), redirectHtml('https://example.com/c2/'));
  assert.equal(fileText(run, 'gone/index.html'), redirectHtml('https://example.com/missing/'));
});

test('TEST-23: a collision, a cycle and a missing target are site/redirect-valid, in source order, at the config file', async () => {
  const run = await fixture();
  const found = ofRule(run.result.diagnostics, 'site/redirect-valid');
  for (const d of found) {
    assertU3Shape(d, 'redirect-valid');
    assert.deepEqual(d.locations, [CONFIG_LOC]);
    assert.equal(d.expected, null);
  }
  assert.deepEqual(found.map((d) => d.actual), ['/a/', '/c1/', '/c2/', '/gone/']);
});

test('TEST-23: a chain is site/redirect-chain at standard (a cycle is also a chain)', async () => {
  const run = await fixture();
  const found = ofRule(run.result.diagnostics, 'site/redirect-chain');
  for (const d of found) {
    assertU3Shape(d, 'redirect-chain');
    assert.deepEqual(d.locations, [CONFIG_LOC]);
  }
  assert.deepEqual(found.map((d) => d.actual), ['/c1/', '/c2/', '/x/']);
  assert.equal(applyCatalogLevels(found, run.config).length, 3, 'kept at standard');
});

test('TEST-23: with levels.site "relaxed" a chain passes and the redirect HTML points one step ahead', async () => {
  const run = await runFixture('emit-redirect-relaxed');
  assert.deepEqual(ofRule(run.result.diagnostics, 'site/redirect-chain').map((d) => d.actual), ['/x/'], 'U3 detects; the level filter drops');
  const kept = applyCatalogLevels([...run.siteDiagnostics, ...run.result.diagnostics], run.config);
  assert.equal(outcomeOf(kept, false), 'pass', summarize(kept));
  assert.equal(fileText(run, 'x/index.html'), redirectHtml('https://example.com/y/'));
  assert.equal(fileText(run, 'y/index.html'), redirectHtml('https://example.com/a/'));
});

test('TEST-23: an external target with allowExternalRedirects false is config/invalid', () => {
  const loaded = loadConfig(undefined, join(FIXTURES, 'emit-redirect-external'));
  assert.equal(loaded.kind, 'invalid');
  if (loaded.kind !== 'invalid') return;
  assert.ok(loaded.diagnostics.length >= 1);
  assert.ok(loaded.diagnostics.every((d) => d.ruleId === 'config/invalid'), summarize(loaded.diagnostics));
});

// ---------------------------------------------------------------- edges

const HOME = { 'index.html': '<title>Home</title>\n<p>x</p>\n', 'a.html': '<title>A</title>\n<p>a</p>\n' };

test('SPEC-29 edge: a self-redirect is a cycle and not a chain', async (t) => {
  const run = await runTree(t, HOME, { redirects: { '/x/': '/x/' } });
  assert.deepEqual(ofRule(run.result.diagnostics, 'site/redirect-valid').map((d) => d.actual), ['/x/']);
  assert.equal(ofRule(run.result.diagnostics, 'site/redirect-chain').length, 0);
});

test('SPEC-29 edge: a source that only leads into a cycle is not on it', async (t) => {
  const run = await runTree(t, HOME, { redirects: { '/t/': '/x/', '/x/': '/y/', '/y/': '/x/' } });
  assert.deepEqual(ofRule(run.result.diagnostics, 'site/redirect-valid').map((d) => d.actual), ['/x/', '/y/']);
  assert.deepEqual(ofRule(run.result.diagnostics, 'site/redirect-chain').map((d) => d.actual), ['/t/', '/x/', '/y/']);
});

test('SPEC-29 edge: collision and missing target on one entry are two diagnostics', async (t) => {
  const run = await runTree(t, HOME, { redirects: { '/a/': '/missing/' } });
  assert.deepEqual(ofRule(run.result.diagnostics, 'site/redirect-valid').map((d) => d.actual), ['/a/', '/a/']);
});

test('SPEC-29 edge: an external target is never missing and never a chain; its page uses the value as written', async (t) => {
  const run = await runTree(t, HOME, { redirects: { '/old/': 'https://other.example/new/' }, allowExternalRedirects: true, basePath: '/docs' });
  assert.deepEqual(run.result.diagnostics, []);
  assert.equal(fileText(run, 'old/index.html'), redirectHtml('https://other.example/new/'));
});

test('SPEC-29 edge: a source equal to a page URL collides even with an external target', async (t) => {
  const run = await runTree(t, HOME, { redirects: { '/a/': 'https://other.example/' }, allowExternalRedirects: true });
  assert.deepEqual(ofRule(run.result.diagnostics, 'site/redirect-valid').map((d) => d.actual), ['/a/']);
});

test('SPEC-29 edge: a page in a group directory collides by its URL; an error page has no URL', async (t) => {
  const run = await runTree(t, { ...HOME, '(docs)/old.html': '<title>Old</title>\n<p>o</p>\n', '404.html': '<title>Gone</title>\n<p>g</p>\n' }, { redirects: { '/old/': '/a/', '/404/': '/' } });
  assert.deepEqual(ofRule(run.result.diagnostics, 'site/redirect-valid').map((d) => d.actual), ['/old/']);
});

test('SPEC-29 edge: internal redirect targets include basePath; the top page is a valid target', async (t) => {
  const run = await runTree(t, HOME, { redirects: { '/old/': '/' }, basePath: '/docs' });
  assert.deepEqual(run.result.diagnostics, []);
  assert.equal(fileText(run, 'old/index.html'), redirectHtml('https://example.com/docs/'));
});

test('SPEC-29 edge: noindex is matched case-sensitively in the merged robots content (NOINDEX stays listed)', async (t) => {
  const run = await runTree(t, {
    ...HOME,
    'b.html': '<title>B</title>\n<meta name="robots" content="NOINDEX">\n<p>b</p>\n',
    'c.html': '<title>C</title>\n<meta name="Robots" content="nofollow, noindex">\n<p>c</p>\n',
  });
  assert.equal(fileText(run, 'sitemap.xml'), sitemap(['https://example.com/', 'https://example.com/a/', 'https://example.com/b/']));
});

test('SPEC-29 edge: a layout robots noindex default excludes every page that does not override it', async (t) => {
  const run = await runTree(t, {
    'layout.html': '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n<meta name="robots" content="noindex">\n</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n',
    'index.html': '<title>Home</title>\n<meta name="robots" content="index">\n<p>x</p>\n',
    'a.html': '<title>A</title>\n<p>a</p>\n',
  });
  assert.equal(fileText(run, 'sitemap.xml'), sitemap(['https://example.com/']));
});

test('SPEC-29 / SPEC-63 (5): the sitemap sorts by code point and has the fixed frame when no page is listed', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<meta name="robots" content="noindex">\n<p>x</p>\n' });
  assert.equal(fileText(run, 'sitemap.xml'), sitemap([]));
  const run2 = await runTree(t, { 'index.html': '<title>H</title>\n<p>x</p>\n', 'b.html': '<title>B</title>\n<p>x</p>\n', 'a-b.html': '<title>AB</title>\n<p>x</p>\n', 'z.html': '<title>Z</title>\n<p>x</p>\n' });
  assert.equal(fileText(run2, 'sitemap.xml'), sitemap(['https://example.com/', 'https://example.com/a-b/', 'https://example.com/b/', 'https://example.com/z/']));
});

test('SPEC-29: the redirect page has no layout applied even when the layout has parts and CSS', async (t) => {
  const run = await runTree(t, { ...HOME, 'layout.css': 'body{}\n' }, { redirects: { '/old/': '/a/' } });
  assert.equal(fileText(run, 'old/index.html'), redirectHtml('https://example.com/a/'));
});
