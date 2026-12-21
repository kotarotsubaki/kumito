/*
 * U2 ownership of CSS and JavaScript (issue #4): SPEC-17, TEST-14, REQ-009 to REQ-011,
 * AC-5. Every case states its complete expected rule list, so an extra or a missing
 * diagnostic fails.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { outcomeOf } from '../src/config/diagnostics.ts';
import type { EffectiveConfig } from '../src/types.ts';
import { summarize } from './helpers/assert.ts';
import { assertRules, byRule, one, resolveTree, rulesAt, whole, type Tree } from './helpers/site.ts';

const OUTER = '<!doctype html>\n<html lang="en">\n<head><title>%s</title></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n';
const PAGE = '<p>x</p>\n';
const JS = '"use strict";\n';
const ORPHAN = 'A same-named .html file in the same folder, or an entry in globalCss.';

/** Resolves `files` plus a valid root outer layout, so no layout rule adds noise. */
async function run(t: Parameters<typeof resolveTree>[0], files: Tree, overrides: Partial<EffectiveConfig> = {}) {
  return resolveTree(t, { 'layout.html': OUTER, ...files }, overrides);
}

describe('TEST-14 (SPEC-17, AC-5)', () => {
  test('TEST-14 x.css without a counterpart -> exactly one files/orphan-css', async (t) => {
    const r = await run(t, { 'x.css': 'a{}\n' });
    assertRules(r.diagnostics, ['files/orphan-css'], 'x.css');
    const d = one(r.diagnostics, 'files/orphan-css', 'x.css');
    assert.deepEqual(d.locations, [whole('src/x.css')]);
    assert.equal(d.actual, 'x.css');
    assert.equal(d.expected, ORPHAN);
    assert.equal(d.stage, 'site');
  });

  test('TEST-14 x.js of a page not in pageJs -> exactly one js/entry-policy', async (t) => {
    const r = await run(t, { 'x.html': PAGE, 'x.js': JS });
    assertRules(r.diagnostics, ['js/entry-policy'], 'x.js');
    const d = one(r.diagnostics, 'js/entry-policy', 'x.js');
    assert.deepEqual(d.locations, [whole('src/x.js')]);
    assert.equal(d.actual, null);
    assert.equal(d.expected, null);
    assert.equal(d.stage, 'site');
  });

  test('TEST-14 layout.js named the same as the outer layout -> js/entry-policy', async (t) => {
    const r = await run(t, { 'layout.js': JS, 'index.html': PAGE }, { pageJs: [] });
    assertRules(r.diagnostics, ['js/entry-policy'], 'layout.js');
    assert.deepEqual(one(r.diagnostics, 'js/entry-policy', 'layout.js').locations, [whole('src/layout.js')]);
  });

  test('TEST-14 x.mjs -> js/entry-policy only', async (t) => {
    const r = await run(t, { 'x.mjs': 'export {};\n' });
    assertRules(r.diagnostics, ['js/entry-policy'], 'x.mjs');
    assert.deepEqual(one(r.diagnostics, 'js/entry-policy', 'x.mjs').locations, [whole('src/x.mjs')]);
  });

  test('TEST-14 a pageJs entry without a .js -> js/page-allow-valid, exit code 1', async (t) => {
    const r = await run(t, { 'guide.html': PAGE }, { pageJs: ['guide.html'] });
    assertRules(r.diagnostics, ['js/page-allow-valid'], 'missing guide.js');
    const d = one(r.diagnostics, 'js/page-allow-valid', 'guide');
    assert.deepEqual(d.locations, []);
    assert.equal(d.actual, 'guide.html');
    assert.equal(d.expected, null);
    assert.equal(d.stage, 'site');
    assert.equal(d.severity, 'error');
    assert.equal(outcomeOf(r.diagnostics, false), 'fail');
  });

  test('TEST-14 404.html in pageJs -> js/page-allow-valid (an error page is not a page here)', async (t) => {
    const r = await run(t, { '404.html': PAGE, '404.js': JS }, { pageJs: ['404.html'] });
    assert.equal(one(r.diagnostics, 'js/page-allow-valid', '404').actual, '404.html');
    // 404.js is beside an error page, so it is not allowed either.
    assertRules(r.diagnostics, ['js/entry-policy', 'js/page-allow-valid'], '404');
    assert.equal(outcomeOf(r.diagnostics, false), 'fail');
  });

  test('TEST-14 a duplicate pageJs entry -> exactly one js/page-allow-valid for the second, outcome fail, never config/invalid', async (t) => {
    const r = await run(t, { 'guide.html': PAGE, 'guide.js': JS }, { pageJs: ['guide.html', 'guide.html'] });
    assertRules(r.diagnostics, ['js/page-allow-valid'], 'duplicate');
    const d = one(r.diagnostics, 'js/page-allow-valid', 'duplicate');
    assert.equal(d.actual, 'guide.html');
    assert.deepEqual(d.locations, []);
    assert.equal(outcomeOf(r.diagnostics, false), 'fail');
    assert.equal(byRule(r.diagnostics, 'config/invalid').length, 0);
    assert.equal(r.diagnostics.some((d2) => d2.stage === 'runtime' || d2.stage === 'config'), false);
  });
});

describe('files/orphan-css (REQ-009)', () => {
  test('valid pairings: page, error page, layout, part, docs/index.css with docs/index.html', async (t) => {
    const r = await run(t, {
      'guide.html': PAGE,
      'guide.css': 'a{}',
      '404.html': PAGE,
      '404.css': 'a{}',
      'layout.css': 'a{}',
      'docs/layout.html': '<section><kumito-slot></kumito-slot></section>',
      'docs/layout.css': 'a{}',
      '_parts/nav.html': PAGE,
      '_parts/nav.css': 'a{}',
      'docs/index.html': PAGE,
      'docs/index.css': 'a{}',
      '(g)/a.html': PAGE,
      '(g)/a.css': 'a{}',
    });
    assert.deepEqual(r.diagnostics, [], summarize(r.diagnostics));
  });

  test('globalCss entries are valid wherever they live; the match is the exact path', async (t) => {
    const r = await run(t, { 'theme/site.css': 'a{}', 'site.css': 'a{}', 'docs/site.css': 'a{}' }, { globalCss: ['theme/site.css', 'site.css'] });
    assertRules(r.diagnostics, ['files/orphan-css'], 'globalCss');
    assert.equal(one(r.diagnostics, 'files/orphan-css', 'docs/site.css').actual, 'docs/site.css');
  });

  test('docs.css does not pair with docs/index.html (different folder)', async (t) => {
    const r = await run(t, { 'docs/index.html': PAGE, 'docs.css': 'a{}' });
    assertRules(r.diagnostics, ['files/orphan-css'], 'docs.css');
    assert.equal(one(r.diagnostics, 'files/orphan-css', 'docs.css').actual, 'docs.css');
  });

  test('a same-named non-html file does not pair: x.css with x.HTML (an asset) or x.htm', async (t) => {
    const r = await run(t, { 'x.HTML': PAGE, 'x.css': 'a{}', 'y.htm': PAGE, 'y.css': 'a{}' });
    assert.deepEqual(byRule(r.diagnostics, 'files/orphan-css').map((d) => d.actual).sort(), ['x.css', 'y.css']);
  });

  test('an orphan CSS file inside _parts is still reported; one diagnostic per file', async (t) => {
    const r = await run(t, { '_parts/lonely.css': 'a{}', 'a.css': 'a{}', 'b/c.css': 'a{}' });
    assert.deepEqual(byRule(r.diagnostics, 'files/orphan-css').map((d) => d.actual).sort(), ['_parts/lonely.css', 'a.css', 'b/c.css']);
    assertRules(r.diagnostics, ['files/orphan-css', 'files/orphan-css', 'files/orphan-css'], 'three orphans');
  });

  test('a pairing across a group boundary does not count: (g)/x.css with x.html', async (t) => {
    const r = await run(t, { 'x.html': PAGE, '(g)/x.css': 'a{}' });
    assertRules(r.diagnostics, ['files/orphan-css'], 'group');
  });
});

describe('js/entry-policy (REQ-010)', () => {
  test('globalJs and an allowed page script are valid', async (t) => {
    const r = await run(t, { 'site.js': JS, 'guide.html': PAGE, 'guide.js': JS, '(g)/x.html': PAGE, '(g)/x.js': JS }, { globalJs: ['site.js'], pageJs: ['guide.html', '(g)/x.html'] });
    assert.deepEqual(r.diagnostics, [], summarize(r.diagnostics));
  });

  test('a globalJs file in _parts gets files/parts-content but not js/entry-policy', async (t) => {
    const r = await run(t, { '_parts/x.js': JS }, { globalJs: ['_parts/x.js'] });
    assertRules(r.diagnostics, ['files/parts-content'], 'global part script');
  });

  test('a script beside a part is a violation even if a page is allowed', async (t) => {
    const r = await run(t, { '_parts/card.html': PAGE, '_parts/card.js': JS, 'guide.html': PAGE, 'guide.js': JS }, { pageJs: ['guide.html'] });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_parts/card.js'), ['files/parts-content', 'js/entry-policy']);
    assertRules(r.diagnostics, ['files/parts-content', 'js/entry-policy'], 'part script');
  });

  test('a script beside an inner layout, an error page, or with no html is a violation', async (t) => {
    const r = await run(t, { 'docs/layout.html': '<section><kumito-slot></kumito-slot></section>', 'docs/layout.js': JS, '404.html': PAGE, '404.js': JS, 'orphan.js': JS });
    assert.deepEqual(byRule(r.diagnostics, 'js/entry-policy').map((d) => d.locations[0]?.file).sort(), ['src/404.js', 'src/docs/layout.js', 'src/orphan.js']);
    assertRules(r.diagnostics, ['js/entry-policy', 'js/entry-policy', 'js/entry-policy'], 'three scripts');
  });

  test('a pageJs page in another folder does not allow a root script of the same name', async (t) => {
    const r = await run(t, { 'docs/x.html': PAGE, 'x.js': JS }, { pageJs: ['docs/x.html'] });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/x.js'), ['js/entry-policy']);
    assert.equal(one(r.diagnostics, 'js/page-allow-valid', 'no docs/x.js').actual, 'docs/x.html');
    assertRules(r.diagnostics, ['js/entry-policy', 'js/page-allow-valid'], 'other folder');
  });

  test('.mjs .cjs .ts .jsx .tsx .mts .cts are always violations, one each', async (t) => {
    const exts = ['mjs', 'cjs', 'ts', 'jsx', 'tsx', 'mts', 'cts'];
    const files: Tree = {};
    for (const e of exts) files[`tool-${e}.${e}`] = 'x';
    const r = await run(t, files, { globalJs: [], pageJs: [] });
    for (const e of exts) assert.deepEqual(rulesAt(r.diagnostics, `src/tool-${e}.${e}`), ['js/entry-policy'], e);
    assert.equal(r.diagnostics.length, exts.length, summarize(r.diagnostics));
  });

  test('x.d.ts -> js/entry-policy (and files/name-chars for the name x.d)', async (t) => {
    const r = await run(t, { 'x.d.ts': 'x' });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/x.d.ts'), ['files/name-chars', 'js/entry-policy']);
  });

  test('a script beside a page with a same-named .mjs: page.mjs is still a violation even when page.html is in pageJs', async (t) => {
    const r = await run(t, { 'page.html': PAGE, 'page.js': JS, 'page.mjs': 'x' }, { pageJs: ['page.html'] });
    assertRules(r.diagnostics, ['js/entry-policy'], 'mjs');
    assert.deepEqual(one(r.diagnostics, 'js/entry-policy', 'page.mjs').locations, [whole('src/page.mjs')]);
  });

  test('extensions are case-sensitive: app.JS and legacy.MJS are not scripts', async (t) => {
    const r = await run(t, { 'app.JS': 'x', 'legacy.MJS': 'x' });
    assert.equal(byRule(r.diagnostics, 'js/entry-policy').length, 0, summarize(r.diagnostics));
    assertRules(r.diagnostics, ['files/name-chars', 'files/name-chars'], 'upper-case extensions');
  });
});

describe('js/page-allow-valid (REQ-011)', () => {
  test('a layout, a part and a missing file in pageJs -> one diagnostic each, in array order', async (t) => {
    const r = await run(t, { 'layout.js': JS, '_parts/nav.html': PAGE }, { pageJs: ['layout.html', 'missing.html', '_parts/nav.html'] });
    const got = byRule(r.diagnostics, 'js/page-allow-valid');
    assert.deepEqual(got.map((d) => d.actual), ['layout.html', 'missing.html', '_parts/nav.html']);
    for (const d of got) assert.deepEqual(d.locations, []);
  });

  test('a duplicate whose first occurrence is invalid -> two diagnostics (missing, then duplicate)', async (t) => {
    const r = await run(t, {}, { pageJs: ['missing.html', 'missing.html'] });
    assert.deepEqual(byRule(r.diagnostics, 'js/page-allow-valid').map((d) => d.actual), ['missing.html', 'missing.html']);
    assertRules(r.diagnostics, ['js/page-allow-valid', 'js/page-allow-valid'], 'invalid duplicate');
  });

  test('a triple entry -> the first is valid, the second and third are duplicates', async (t) => {
    const r = await run(t, { 'guide.html': PAGE, 'guide.js': JS }, { pageJs: ['guide.html', 'guide.html', 'guide.html'] });
    assertRules(r.diagnostics, ['js/page-allow-valid', 'js/page-allow-valid'], 'triple');
  });

  test('a folder named x.js is not a script file -> js/page-allow-valid for x.html', async (t) => {
    const r = await run(t, { 'x.html': PAGE, 'x.js/readme': 'x' }, { pageJs: ['x.html'] });
    assert.equal(one(r.diagnostics, 'js/page-allow-valid', 'x.js folder').actual, 'x.html');
  });

  test('the order of diagnostics follows the array, not the path order', async (t) => {
    const r = await run(t, {}, { pageJs: ['b.html', 'a.html'] });
    assert.deepEqual(byRule(r.diagnostics, 'js/page-allow-valid').map((d) => d.actual), ['b.html', 'a.html']);
  });

  test('a page in a route group with its script is valid', async (t) => {
    const r = await run(t, { '(g)/a.html': PAGE, '(g)/a.js': JS }, { pageJs: ['(g)/a.html'] });
    assert.deepEqual(r.diagnostics, [], summarize(r.diagnostics));
  });

  test('js/page-allow-valid alone gives outcome fail (exit 1), never error', async (t) => {
    const r = await run(t, { 'index.html': PAGE }, { pageJs: ['missing.html'] });
    assertRules(r.diagnostics, ['js/page-allow-valid'], 'alone');
    assert.equal(outcomeOf(r.diagnostics, false), 'fail');
  });
});
