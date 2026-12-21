/*
 * U2 output-path collisions (issue #4): SPEC-20, TEST-16, REQ-015, REQ-016, AC-7.
 * Catalog counting (owner decision, OQ-9): one diagnostic per conflicting output path,
 * per category (same path, containment, reserved area), listing every producer.
 * On-disk fixtures that need a file and a folder at one source path are realized through
 * route-group removal (OQ-11).
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Diagnostic, EffectiveConfig, Location } from '../src/types.ts';
import { summarize } from './helpers/assert.ts';
import { CONFIG_NAME, byRule, locFiles, one, resolveTree, whole, type Resolved, type Tree } from './helpers/site.ts';

const OUTER = '<!doctype html>\n<html lang="en">\n<head><title>%s</title></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n';
const PAGE = '<p>x</p>\n';
const EXPECTED = 'A unique output path outside _kumito.';

function conflicts(r: Resolved): Diagnostic[] {
  return byRule(r.diagnostics, 'files/route-conflict');
}

async function run(t: Parameters<typeof resolveTree>[0], files: Tree, overrides: Partial<EffectiveConfig> = {}, configName = CONFIG_NAME): Promise<Resolved> {
  return resolveTree(t, { 'layout.html': OUTER, ...files }, overrides, configName);
}

function assertConflict(d: Diagnostic, actual: string, locations: Location[], context: string): void {
  assert.equal(d.actual, actual, `${context}: actual`);
  assert.deepEqual(d.locations, locations, `${context}: locations ${summarize(d.locations)}`);
  assert.equal(d.expected, EXPECTED, `${context}: expected`);
  assert.equal(d.stage, 'site', `${context}: stage`);
  assert.equal(d.severity, 'error', `${context}: severity`);
}

describe('TEST-16 (SPEC-20, AC-7)', () => {
  test('TEST-16 a.html and a/index.html -> one files/route-conflict with both locations', async (t) => {
    const r = await run(t, { 'a.html': PAGE, 'a/index.html': PAGE });
    assert.equal(conflicts(r).length, 1, summarize(r.diagnostics));
    assertConflict(conflicts(r)[0] as Diagnostic, 'a/index.html', [whole('src/a.html'), whole('src/a/index.html')], 'a.html');
  });

  test('TEST-16 (x)/a.html and a.html -> one conflict (group removal)', async (t) => {
    const r = await run(t, { '(x)/a.html': PAGE, 'a.html': PAGE });
    assert.equal(conflicts(r).length, 1, summarize(r.diagnostics));
    assertConflict(conflicts(r)[0] as Diagnostic, 'a/index.html', [whole('src/(x)/a.html'), whole('src/a.html')], 'group');
  });

  test('TEST-16 an asset sitemap.xml collides with the generated sitemap; the reserved item has no location', async (t) => {
    const r = await run(t, { 'sitemap.xml': '<urlset/>\n' });
    assert.equal(conflicts(r).length, 1, summarize(r.diagnostics));
    assertConflict(conflicts(r)[0] as Diagnostic, 'sitemap.xml', [whole('src/sitemap.xml')], 'sitemap');
  });

  test('TEST-16 an extensionless asset guide (via (g)/guide) and a page guide/x.html -> containment, actual guide', async (t) => {
    const r = await run(t, { '(g)/guide': 'x', 'guide/x.html': PAGE });
    assert.equal(conflicts(r).length, 1, summarize(r.diagnostics));
    assertConflict(conflicts(r)[0] as Diagnostic, 'guide', [whole('src/(g)/guide'), whole('src/guide/x.html')], 'containment');
  });

  test('TEST-16 a redirect source /img/ and an extensionless asset img -> conflict located at the file, then the config file', async (t) => {
    const r = await run(t, { img: 'x' }, { redirects: { '/img/': '/' } });
    assert.equal(conflicts(r).length, 1, summarize(r.diagnostics));
    assertConflict(conflicts(r)[0] as Diagnostic, 'img', [whole('src/img'), whole(CONFIG_NAME)], 'redirect');
  });

  test('TEST-16 a redirect source equal to a page URL -> no files/route-conflict (site/redirect-valid is #5)', async (t) => {
    const r = await run(t, { 'guide.html': PAGE, 'guide/index.htm': 'x' }, { redirects: { '/guide/': '/other/' } });
    assert.equal(conflicts(r).length, 0, summarize(r.diagnostics));
    assert.equal(byRule(r.diagnostics, 'site/redirect-valid').length, 0, 'U2 never produces site/redirect-valid');
  });

  test('a redirect whose TARGET is a page URL still yields its source conflict', async (t) => {
    const r = await run(t, { img: 'x', 'guide.html': PAGE }, { redirects: { '/img/': '/guide/' } });
    assert.equal(conflicts(r).length, 1, summarize(r.diagnostics));
    assertConflict(conflicts(r)[0] as Diagnostic, 'img', [whole('src/img'), whole(CONFIG_NAME)], 'target');
  });

  test('a redirect source equal to the URL of a page inside a group is exempt too', async (t) => {
    const r = await run(t, { '(g)/a.html': PAGE, '(g)/a/x.png': 'x' }, { redirects: { '/a/': '/b/' } });
    assert.equal(conflicts(r).length, 0, summarize(r.diagnostics));
  });

  test('an error page URL is not a page URL: a redirect /404/ still produces 404/index.html', async (t) => {
    const r = await run(t, { '404.html': PAGE, '(g)/404': 'x' }, { redirects: { '/404/': '/' } });
    assert.equal(conflicts(r).length, 1, summarize(r.diagnostics));
    assertConflict(conflicts(r)[0] as Diagnostic, '404', [whole('src/(g)/404'), whole(CONFIG_NAME)], '404 redirect');
  });

  test('the redirect location uses the caller-supplied configuration file name as is', async (t) => {
    const r = await run(t, { img: 'x' }, { redirects: { '/img/': '/' } }, 'config/site.kumito.jsonc');
    assertConflict(one(r.diagnostics, 'files/route-conflict', 'name'), 'img', [whole('src/img'), whole('config/site.kumito.jsonc')], 'config name');
  });

  test('a deeper redirect source /a/b/ is contained by an asset a', async (t) => {
    const r = await run(t, { a: 'x' }, { redirects: { '/a/b/': '/' } });
    assertConflict(one(r.diagnostics, 'files/route-conflict', 'deep redirect'), 'a', [whole('src/a'), whole(CONFIG_NAME)], 'deep redirect');
  });

  test('redirect locations come after file locations, in URL order', async (t) => {
    const r = await run(t, { '(g)/a': 'x', 'a/z.png': 'x' }, { redirects: { '/a/c/': '/', '/a/b/': '/' } });
    const d = one(r.diagnostics, 'files/route-conflict', 'order');
    assertConflict(d, 'a', [whole('src/(g)/a'), whole('src/a/z.png'), whole(CONFIG_NAME), whole(CONFIG_NAME)], 'order');
  });
});

describe('counting and ordering (REQ-015, REQ-016)', () => {
  test('three producers of one path -> one diagnostic with three locations in code point order', async (t) => {
    const r = await run(t, { 'a.html': PAGE, '(y)/a.html': PAGE, '(x)/a.html': PAGE });
    assert.equal(conflicts(r).length, 1, summarize(r.diagnostics));
    assertConflict(conflicts(r)[0] as Diagnostic, 'a/index.html', [whole('src/(x)/a.html'), whole('src/(y)/a.html'), whole('src/a.html')], 'three');
  });

  test('a.html, a/index.html and (g)/a/index.html -> one diagnostic with three locations', async (t) => {
    const r = await run(t, { 'a.html': PAGE, 'a/index.html': PAGE, '(g)/a/index.html': PAGE });
    assert.equal(conflicts(r).length, 1);
    assert.deepEqual(locFiles(conflicts(r)[0] as Diagnostic), ['src/(g)/a/index.html', 'src/a.html', 'src/a/index.html']);
  });

  test('two assets through groups: (a)/img/x.png and (b)/img/x.png', async (t) => {
    const r = await run(t, { '(a)/img/x.png': 'x', '(b)/img/x.png': 'x' });
    assertConflict(one(r.diagnostics, 'files/route-conflict', 'assets'), 'img/x.png', [whole('src/(a)/img/x.png'), whole('src/(b)/img/x.png')], 'assets');
  });

  test('(one)/a and (two)/a/x.png -> containment at a', async (t) => {
    const r = await run(t, { '(one)/a': 'x', '(two)/a/x.png': 'x' });
    assertConflict(one(r.diagnostics, 'files/route-conflict', 'containment'), 'a', [whole('src/(one)/a'), whole('src/(two)/a/x.png')], 'containment');
  });

  test('one containment diagnostic lists P first, then every contained producer', async (t) => {
    const r = await run(t, { '(g)/docs': 'x', 'docs/a.png': 'x', 'docs/b/c.png': 'x' });
    assertConflict(one(r.diagnostics, 'files/route-conflict', 'many'), 'docs', [whole('src/(g)/docs'), whole('src/docs/a.png'), whole('src/docs/b/c.png')], 'many');
  });

  test('nested containment gives one diagnostic per containing path', async (t) => {
    const r = await run(t, { '(g)/a': 'x', '(h)/a/b': 'x', 'a/b/c.png': 'x' });
    const got = conflicts(r);
    assert.deepEqual(got.map((d) => d.actual).sort(), ['a', 'a/b'], summarize(got));
    const ab = got.find((d) => d.actual === 'a/b') as Diagnostic;
    assert.deepEqual(locFiles(ab), ['src/(h)/a/b', 'src/a/b/c.png']);
    const a = got.find((d) => d.actual === 'a') as Diagnostic;
    assert.equal(locFiles(a)[0], 'src/(g)/a');
    assert.deepEqual([...locFiles(a)].sort(), ['src/(g)/a', 'src/(h)/a/b', 'src/a/b/c.png']);
  });

  test('a prefix that is not a whole segment is not containment: a and ab/x.png, a.png and a/x.png', async (t) => {
    const r = await run(t, { '(g)/a': 'x', 'ab/x.png': 'x', 'b.png': 'x', 'b/x.png': 'x' });
    assert.equal(conflicts(r).length, 0, summarize(r.diagnostics));
  });

  test('paths are compared exactly: Sitemap.xml and docs/sitemap.xml do not collide with the sitemap', async (t) => {
    const r = await run(t, { 'Sitemap.xml': 'x', 'docs/sitemap.xml': 'x' });
    assert.equal(conflicts(r).length, 0, summarize(r.diagnostics));
  });

  test('a group sitemap (g)/sitemap.xml collides with the generated sitemap', async (t) => {
    const r = await run(t, { '(g)/sitemap.xml': 'x' });
    assertConflict(one(r.diagnostics, 'files/route-conflict', 'group sitemap'), 'sitemap.xml', [whole('src/(g)/sitemap.xml')], 'group sitemap');
  });

  test('layouts, parts, CSS and JS have no output path: same names in two groups do not collide', async (t) => {
    const r = await run(t, { '(a)/x.css': 'a{}', '(b)/x.css': 'a{}', '(a)/x.js': 'x', '(b)/x.js': 'x', '(a)/layout.html': OUTER, '(b)/layout.html': OUTER });
    assert.equal(conflicts(r).length, 0, summarize(r.diagnostics));
  });

  test('unrelated pages and a non-colliding redirect -> no conflict', async (t) => {
    const r = await run(t, { 'a.html': PAGE, 'b.html': PAGE, 'index.html': PAGE, '404.html': PAGE, 'img/a.png': 'x' }, { redirects: { '/old/': '/a/' } });
    assert.deepEqual(r.diagnostics, [], summarize(r.diagnostics));
  });

  test('llms.txt is not reserved by U2 (#13 adds it)', async (t) => {
    const r = await run(t, { 'llms.txt': 'x' });
    assert.equal(conflicts(r).length, 0, summarize(r.diagnostics));
  });
});

describe('the reserved _kumito area (REQ-015, AC-7)', () => {
  test('_kumito/logo.png -> one reserved-area conflict at the file', async (t) => {
    const r = await run(t, { '_kumito/logo.png': 'x' });
    assertConflict(one(r.diagnostics, 'files/route-conflict', '_kumito'), '_kumito/logo.png', [whole('src/_kumito/logo.png')], '_kumito');
  });

  test('a page _kumito.html produces _kumito/index.html in the reserved area', async (t) => {
    const r = await run(t, { '_kumito.html': PAGE });
    assertConflict(one(r.diagnostics, 'files/route-conflict', '_kumito page'), '_kumito/index.html', [whole('src/_kumito.html')], '_kumito page');
  });

  test('(one)/_kumito + (two)/_kumito/y.png -> reserved _kumito, reserved _kumito/y.png and containment _kumito', async (t) => {
    const r = await run(t, { '(one)/_kumito': 'x', '(two)/_kumito/y.png': 'x' });
    const got = conflicts(r).map((d) => [d.actual, locFiles(d)]);
    const sorted = (list: unknown[][]) => [...list].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    assert.deepEqual(sorted(got), sorted([
      ['_kumito', ['src/(one)/_kumito']],
      ['_kumito/y.png', ['src/(two)/_kumito/y.png']],
      ['_kumito', ['src/(one)/_kumito', 'src/(two)/_kumito/y.png']],
    ]), summarize(conflicts(r)));
  });

  test('_kumitox.png and x/_kumito/a.png are outside the reserved area', async (t) => {
    const r = await run(t, { '_kumitox.png': 'x', 'x/_kumito/a.png': 'x' });
    assert.equal(conflicts(r).length, 0, summarize(r.diagnostics));
  });
});
