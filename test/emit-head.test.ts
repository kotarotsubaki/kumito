/*
 * TEST-45 (SPEC-62): the head Kumito outputs — exact order and bytes, the CSP value for
 * every head argument, error pages, and html/no-manual-generated-head. Fixtures
 * `emit-head` (basePath "/docs", allowExternalResources ["https://img.example"]) and
 * `emit-head-manual`, plus scratch-tree edges.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { HeadArgs } from '../src/emit/index.ts';
import { summarize } from './helpers/assert.ts';
import { assertU3Shape, atFile, DEFAULT_HEAD, fileText, hash16, headOf, ofRule, runFixture, runTree } from './helpers/compose.ts';
import { FIXTURES, REPO } from './helpers/layout.ts';

const LAYOUT_CSS = `/docs/_kumito/layout.${hash16('body { margin: 0; }\n')}.css`;

/** The SPEC-62 CSP value. */
function csp(o: { a?: string[]; f?: string[]; externalOff?: boolean; formOff?: boolean; noNetworkOff?: boolean }): string {
  const A = (o.a ?? []).map((x) => ' ' + x).join('');
  const F = (o.f ?? []).map((x) => ' ' + x).join('');
  const X = o.externalOff ? ' https:' : '';
  const Y = o.formOff ? ' https:' : '';
  const C = o.noNetworkOff ? "'self' https:" : "'none'";
  return `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:${A}${X}; font-src 'self' data:; media-src 'self' data:${A}${X}; connect-src ${C}; object-src 'none'; base-uri 'none'; form-action 'self'${F}${Y}`;
}

function generated(cspValue: string): string {
  return `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${cspValue}"><meta name="referrer" content="strict-origin-when-cross-origin">`;
}

function cspIn(html: string): string {
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html);
  if (!m) assert.fail(`no CSP meta in ${summarize(html)}`);
  return m[1]!;
}

const IMG = ['https://img.example'];

test('TEST-45: the output head of a page is charset -> CSP -> referrer -> layout contents -> canonical, og:url -> og:title, og:description -> links, byte for byte', async () => {
  const run = await runFixture('emit-head');
  assert.equal(
    headOf(fileText(run, 'index.html')),
    '<head>' + generated(csp({ a: IMG })) +
      '\n<title>Home | Site</title>\n<meta name="description" content="Site description">\n' +
      '<link rel="canonical" href="https://example.com/docs/"><meta property="og:url" content="https://example.com/docs/">' +
      '<meta property="og:title" content="Home"><meta property="og:description" content="Site description">' +
      `<link rel="stylesheet" href="${LAYOUT_CSS}"></head>`,
  );
  assert.ok(fileText(run, 'index.html').startsWith('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'));
  assert.deepEqual(run.result.diagnostics, []);
});

test('TEST-45: a page that writes og:title gets none generated; og:description is still supplied', async () => {
  const run = await runFixture('emit-head');
  assert.equal(
    headOf(fileText(run, 'og-title/index.html')),
    '<head>' + generated(csp({ a: IMG })) +
      '\n<title>Og | Site</title>\n<meta name="description" content="Site description"><meta property="og:title" content="Custom">\n' +
      '<link rel="canonical" href="https://example.com/docs/og-title/"><meta property="og:url" content="https://example.com/docs/og-title/">' +
      '<meta property="og:description" content="Site description">' +
      `<link rel="stylesheet" href="${LAYOUT_CSS}"></head>`,
  );
});

test('TEST-45: an error page has no canonical and no og', async () => {
  const run = await runFixture('emit-head');
  const head = headOf(fileText(run, '404.html'));
  assert.equal(
    head,
    '<head>' + generated(csp({ a: IMG })) +
      '\n<title>Not found | Site</title>\n<meta name="description" content="Site description">\n' +
      `<link rel="stylesheet" href="${LAYOUT_CSS}"></head>`,
  );
  assert.doesNotMatch(head, /canonical|og:/);
});

test('TEST-45: connect-src is \'none\' by default and \'self\' https: when js/no-network resolves to off', async () => {
  const off = await runFixture('emit-head', { ...DEFAULT_HEAD, noNetworkOff: true });
  assert.equal(cspIn(fileText(off, 'index.html')), csp({ a: IMG, noNetworkOff: true }));
  assert.ok(cspIn(fileText(off, 'index.html')).includes("connect-src 'self' https:;"));
  const on = await runFixture('emit-head');
  assert.ok(cspIn(fileText(on, 'index.html')).includes("connect-src 'none';"));
});

test('TEST-45: levels.js "relaxed" resolves js/no-network to off (catalog), the same head argument as "off"', () => {
  const js = JSON.parse(readFileSync(join(REPO, 'catalog', 'js.json'), 'utf8')) as { rules: { id: string; levels: Record<string, unknown> }[] };
  const rule = js.rules.find((r) => r.id === 'js/no-network');
  assert.ok(rule);
  assert.equal(rule.levels.relaxed, null);
  assert.notEqual(rule.levels.standard, null);
});

test('TEST-45: with allowOrigins empty there is no extra space and form-action \'self\' ends the value', async () => {
  const run = await runFixture('emit-head');
  const value = cspIn(fileText(run, 'index.html'));
  assert.ok(value.endsWith("; form-action 'self'"), value);
});

test('TEST-45: allowOrigins are appended to form-action in order, each after one space', async () => {
  const head: HeadArgs = { ...DEFAULT_HEAD, allowOrigins: ['https://forms.example', 'https://b.example:8443'] };
  const run = await runFixture('emit-head', head);
  assert.equal(cspIn(fileText(run, 'index.html')), csp({ a: IMG, f: head.allowOrigins }));
});

test('TEST-45: site/external-resource off appends " https:" to the end of img-src and media-src', async () => {
  const run = await runFixture('emit-head', { ...DEFAULT_HEAD, externalResourceOff: true });
  const value = cspIn(fileText(run, 'index.html'));
  assert.equal(value, csp({ a: IMG, externalOff: true }));
  assert.ok(value.includes("img-src 'self' data: https://img.example https:;"));
  assert.ok(value.includes("media-src 'self' data: https://img.example https:;"));
});

test('TEST-45: html/form-action off appends " https:" to the end of form-action', async () => {
  const run = await runFixture('emit-head', { ...DEFAULT_HEAD, formActionOff: true });
  const value = cspIn(fileText(run, 'index.html'));
  assert.equal(value, csp({ a: IMG, formOff: true }));
  assert.ok(value.endsWith("form-action 'self' https:"));
});

test('TEST-45: media-src contains data:', async () => {
  const run = await runFixture('emit-head');
  assert.ok(cspIn(fileText(run, 'index.html')).includes("media-src 'self' data:"));
});

test('TEST-45: every flag at once', async () => {
  const head: HeadArgs = { allowOrigins: ['https://f.example'], externalResourceOff: true, formActionOff: true, noNetworkOff: true };
  const run = await runFixture('emit-head', head);
  assert.equal(cspIn(fileText(run, 'index.html')), csp({ a: IMG, f: ['https://f.example'], externalOff: true, formOff: true, noNetworkOff: true }));
  assert.equal(cspIn(fileText(run, '404.html')), csp({ a: IMG, f: ['https://f.example'], externalOff: true, formOff: true, noNetworkOff: true }));
});

test('SPEC-62: with no allowExternalResources <A> is empty', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  assert.equal(cspIn(fileText(run, 'index.html')), csp({}));
  assert.ok(cspIn(fileText(run, 'index.html')).includes("img-src 'self' data:; font-src"));
});

test('SPEC-62: several allowExternalResources keep configuration order', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n' }, { allowExternalResources: ['https://z.example', 'https://a.example'] });
  assert.equal(cspIn(fileText(run, 'index.html')), csp({ a: ['https://z.example', 'https://a.example'] }));
});

test('SPEC-62: og:description is not supplied without a description meta; og:title uses the title string, escaped', async (t) => {
  const run = await runTree(t, { 'index.html': '<title> A &amp; "B" </title>\n<p>x</p>\n' });
  const head = headOf(fileText(run, 'index.html'));
  assert.ok(head.includes('<meta property="og:title" content="A &amp; &quot;B&quot;">'), head);
  assert.doesNotMatch(head, /og:description/);
});

test('SPEC-62: a page description supplies og:description unless the page writes og:description', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>Home</title>\n<meta name="description" content="Mine">\n<p>x</p>\n',
    'b.html': '<title>B</title>\n<meta name="description" content="Mine">\n<meta property="og:description" content="Theirs">\n<p>x</p>\n',
  });
  assert.ok(headOf(fileText(run, 'index.html')).includes('<meta property="og:description" content="Mine">'));
  const b = headOf(fileText(run, 'b/index.html'));
  assert.equal((b.match(/og:description/g) ?? []).length, 1, b);
  assert.ok(b.includes('<meta property="og:description" content="Theirs">'));
});

test('SPEC-62: the canonical URL is siteUrl + basePath + page URL', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n', 'guide/intro.html': '<title>I</title>\n<p>x</p>\n' }, { basePath: '/a/b' });
  assert.ok(headOf(fileText(run, 'guide/intro/index.html')).includes('<link rel="canonical" href="https://example.com/a/b/guide/intro/"><meta property="og:url" content="https://example.com/a/b/guide/intro/">'));
});

test('TEST-45: <meta charset>, canonical, og:url, CSP and referrer in the outer layout are html/no-manual-generated-head; viewport and refresh are not', async () => {
  const root = join(FIXTURES, 'emit-head-manual');
  const run = await runFixture('emit-head-manual');
  const found = ofRule(run.result.diagnostics, 'html/no-manual-generated-head');
  for (const d of found) assertU3Shape(d, 'no-manual-generated-head');
  assert.deepEqual(found.map((d) => d.locations), [
    [atFile(root, 'layout.html', '<meta charset="utf-8">')],
    [atFile(root, 'layout.html', '<link rel="canonical" href="https://example.com/">')],
    [atFile(root, 'layout.html', '<meta property="og:url" content="https://example.com/">')],
    [atFile(root, 'layout.html', '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'">')],
    [atFile(root, 'layout.html', '<meta name="referrer" content="no-referrer">')],
  ]);
  assert.deepEqual(run.result.diagnostics.map((d) => d.ruleId), Array(5).fill('html/no-manual-generated-head'));
});

test('SPEC-62 edge: rel tokens, http-equiv and name are compared ASCII case-insensitively; property exactly', async (t) => {
  const layout = '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n<link rel="Alternate CANONICAL" href="/">\n<meta http-equiv="content-security-policy" content="x">\n<meta name="REFERRER" content="x">\n<meta property="OG:URL" content="x">\n</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n';
  const run = await runTree(t, { 'layout.html': layout, 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  assert.equal(ofRule(run.result.diagnostics, 'html/no-manual-generated-head').length, 3, summarize(run.result.diagnostics));
});

test('SPEC-62 edge: a generated tag outside the outer layout head is not html/no-manual-generated-head', async (t) => {
  const layout = '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n<link rel="canonical" href="/">\n<kumito-slot></kumito-slot>\n</body>\n</html>\n';
  const run = await runTree(t, { 'layout.html': layout, 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  assert.equal(ofRule(run.result.diagnostics, 'html/no-manual-generated-head').length, 0);
});
