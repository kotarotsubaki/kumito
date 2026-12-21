/*
 * U2 classification, URLs and output paths (issue #4): SPEC-15, SPEC-16, TEST-13, TEST-53
 * (classification and name parts), REQ-006 to REQ-008, AC-4 and AC-8.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { classifyFiles, isJunkMatched } from '../src/site/classify.ts';
import type { EffectiveConfig, SourceFile } from '../src/types.ts';
import { summarize } from './helpers/assert.ts';
import { byRule, one, resolveTree, rulesAt, siteConfig, whole } from './helpers/site.ts';

const OUTER = '<!doctype html>\n<html lang="en">\n<head><title>%s</title></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n';
const PAGE = '<p>x</p>\n';
const PLACE = 'A file directly in the source root named 400.html to 599.html.';
const U2_FILES_RULES = [
  'files/symlink',
  'files/name-chars',
  'files/windows-reserved',
  'files/reserved-dir',
  'files/error-page-place',
  'files/parts-content',
  'files/orphan-css',
  'files/route-conflict',
];

type Row = { kind: SourceFile['kind']; url: string | undefined; hasUrl: boolean; outPath: string | null };

function row(f: SourceFile): Row {
  return { kind: f.kind, url: f.url, hasUrl: Object.prototype.hasOwnProperty.call(f, 'url'), outPath: f.outPath };
}

function snapshot(files: SourceFile[]): Record<string, Row> {
  return Object.fromEntries(files.map((f) => [f.path, row(f)]));
}

const page = (url: string, outPath: string): Row => ({ kind: 'page', url, hasUrl: true, outPath });
const noUrl = (kind: SourceFile['kind'], outPath: string | null): Row => ({ kind, url: undefined, hasUrl: false, outPath });

describe('TEST-13 classification and output snapshot (SPEC-15, SPEC-16, AC-4)', () => {
  test('TEST-13 the classification and output table', async (t) => {
    const r = await resolveTree(t, {
      'index.html': PAGE,
      'guide.html': PAGE,
      'docs/index.html': PAGE,
      'docs/guide.html': PAGE,
      'a/b.html': PAGE,
      '(g)/about.html': PAGE,
      '(a)/(b)/c/d.html': PAGE,
      'x/(g)/y.html': PAGE,
      '404.html': PAGE,
      '500.html': PAGE,
      'guide/404.html': PAGE,
      '700.html': PAGE,
      'layout.html': OUTER,
      'docs/layout.html': '<section><kumito-slot></kumito-slot></section>\n',
      '_parts/nav.html': PAGE,
      '_parts/nav.css': 'a{}\n',
      '_parts/logo.png': 'x',
      'guide.css': 'a{}\n',
      '(g)/img/a.png': 'x',
      'img/b.png': 'x',
      'robots.txt': 'x',
      'files/report': 'x',
    });
    assert.deepEqual(snapshot(r.site.files), {
      '(a)/(b)/c/d.html': page('/c/d/', 'c/d/index.html'),
      '(g)/about.html': page('/about/', 'about/index.html'),
      '(g)/img/a.png': noUrl('asset', 'img/a.png'),
      '404.html': noUrl('error-page', '404.html'),
      '500.html': noUrl('error-page', '500.html'),
      '700.html': page('/700/', '700/index.html'),
      '_parts/logo.png': noUrl('asset', '_parts/logo.png'),
      '_parts/nav.css': noUrl('css', null),
      '_parts/nav.html': noUrl('part', null),
      'a/b.html': page('/a/b/', 'a/b/index.html'),
      'docs/guide.html': page('/docs/guide/', 'docs/guide/index.html'),
      'docs/index.html': page('/docs/', 'docs/index.html'),
      'docs/layout.html': noUrl('layout', null),
      'files/report': noUrl('asset', 'files/report'),
      'guide.css': noUrl('css', null),
      'guide.html': page('/guide/', 'guide/index.html'),
      'guide/404.html': page('/guide/404/', 'guide/404/index.html'),
      'img/b.png': noUrl('asset', 'img/b.png'),
      'index.html': page('/', 'index.html'),
      'layout.html': noUrl('layout', null),
      'robots.txt': noUrl('asset', 'robots.txt'),
      'x/(g)/y.html': page('/x/y/', 'x/y/index.html'),
    });
    const extra = r.diagnostics.map((d) => [d.ruleId, d.locations[0]?.file, d.actual, d.expected]).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
    assert.deepEqual(
      extra,
      [
        ['files/error-page-place', 'src/700.html', '700.html', PLACE],
        ['files/parts-content', 'src/_parts/logo.png', '.png', '.html or .css'],
        ['files/error-page-place', 'src/guide/404.html', 'guide/404.html', PLACE],
      ].sort((a, b) => String(a[1]).localeCompare(String(b[1]))),
      summarize(r.diagnostics),
    );
    for (const d of r.diagnostics) {
      assert.deepEqual(d.locations, [whole(d.locations[0]?.file as string)]);
      assert.equal(d.stage, 'source');
    }
  });

  test('TEST-13 error-page boundaries: 399 600 000 -> files/error-page-place; 400 599 are error pages; 4040 and 40 are ordinary', async (t) => {
    const r = await resolveTree(t, {
      'layout.html': OUTER,
      '399.html': PAGE,
      '400.html': PAGE,
      '599.html': PAGE,
      '600.html': PAGE,
      '000.html': PAGE,
      '4040.html': PAGE,
      '40.html': PAGE,
      '40a.html': PAGE,
    });
    const snap = snapshot(r.site.files);
    assert.deepEqual(snap['400.html'], noUrl('error-page', '400.html'));
    assert.deepEqual(snap['599.html'], noUrl('error-page', '599.html'));
    assert.deepEqual(snap['399.html'], page('/399/', '399/index.html'));
    assert.deepEqual(snap['600.html'], page('/600/', '600/index.html'));
    assert.deepEqual(snap['000.html'], page('/000/', '000/index.html'));
    assert.deepEqual(snap['4040.html'], page('/4040/', '4040/index.html'));
    assert.deepEqual(snap['40.html'], page('/40/', '40/index.html'));
    assert.deepEqual(snap['40a.html'], page('/40a/', '40a/index.html'));
    const places = byRule(r.diagnostics, 'files/error-page-place').map((d) => d.actual).sort();
    assert.deepEqual(places, ['000.html', '399.html', '600.html']);
    assert.equal(r.diagnostics.length, 3, summarize(r.diagnostics));
  });

  test('(docs)/404.html is not in the root: a page /404/ with files/error-page-place', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '(docs)/404.html': PAGE, '(docs)/a/500.html': PAGE });
    const snap = snapshot(r.site.files);
    assert.deepEqual(snap['(docs)/404.html'], page('/404/', '404/index.html'));
    assert.deepEqual(snap['(docs)/a/500.html'], page('/a/500/', 'a/500/index.html'));
    assert.deepEqual(byRule(r.diagnostics, 'files/error-page-place').map((d) => d.actual).sort(), ['(docs)/404.html', '(docs)/a/500.html']);
  });

  test('a.HTML, app.JS, x.mjs, x.ts, a.Css and a file with no extension are assets (exact extension)', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'a.HTML': PAGE, 'app.JS': 'x', 'x.mjs': 'x', 'x.ts': 'x', 'a.Css': 'x', 'noext': 'x', 'x.cjs': 'x', 'x.jsx': 'x' });
    const snap = snapshot(r.site.files);
    for (const p of ['a.HTML', 'app.JS', 'x.mjs', 'x.ts', 'a.Css', 'noext', 'x.cjs', 'x.jsx']) assert.deepEqual(snap[p], noUrl('asset', p), p);
    assert.equal(byRule(r.diagnostics, 'files/orphan-css').length, 0, 'a.Css is not CSS');
  });

  test('css and js files have no output path of their own', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'index.html': PAGE, 'index.css': 'a{}', 'docs/x.js': 'x' }, { globalJs: ['docs/x.js'] });
    const snap = snapshot(r.site.files);
    assert.deepEqual(snap['index.css'], noUrl('css', null));
    assert.deepEqual(snap['docs/x.js'], noUrl('js', null));
  });

  test('url and outPath never include basePath (U3 applies it)', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'guide.html': PAGE, 'img/a.png': 'x', '404.html': PAGE }, { basePath: '/docs' });
    const snap = snapshot(r.site.files);
    assert.deepEqual(snap['guide.html'], page('/guide/', 'guide/index.html'));
    assert.deepEqual(snap['img/a.png'], noUrl('asset', 'img/a.png'));
    assert.deepEqual(snap['404.html'], noUrl('error-page', '404.html'));
  });
});

describe('TEST-53 parts and name parts (SPEC-15, SPEC-14)', () => {
  test('TEST-53 _parts/layout.html and _parts/404.html are parts with no files/error-page-place', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '_parts/layout.html': '<body>x</body>', '_parts/404.html': PAGE, '_parts/sub/700.html': PAGE });
    const snap = snapshot(r.site.files);
    assert.deepEqual(snap['_parts/layout.html'], noUrl('part', null));
    assert.deepEqual(snap['_parts/404.html'], noUrl('part', null));
    assert.deepEqual(snap['_parts/sub/700.html'], noUrl('part', null));
    assert.equal(byRule(r.diagnostics, 'files/error-page-place').length, 0);
    assert.equal(byRule(r.diagnostics, 'core/inner-layout-document').length, 0, 'a part is never a layout');
    assert.deepEqual(r.diagnostics, [], summarize(r.diagnostics));
  });

  test('TEST-53 _parts/(g)/a.html -> files/name-chars at src/_parts/(g); the group is not removed there', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '_parts/(g)/a.html': PAGE });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_parts/(g)'), ['files/name-chars']);
    assert.equal(one(r.diagnostics, 'files/name-chars', '_parts/(g)').actual, '(g)');
    assert.deepEqual(snapshot(r.site.files)['_parts/(g)/a.html'], noUrl('part', null));
    assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
  });

  test('TEST-53 a folder v1.0/ and a.min.js -> files/name-chars each', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'v1.0/index.html': PAGE, 'a.min.js': 'x' }, { globalJs: ['a.min.js'] });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/v1.0'), ['files/name-chars']);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/a.min.js'), ['files/name-chars']);
    assert.equal(one(r.diagnostics.filter((d) => d.locations[0]?.file === 'src/v1.0'), 'files/name-chars', 'v1.0').actual, 'v1.0');
    assert.equal(one(r.diagnostics.filter((d) => d.locations[0]?.file === 'src/a.min.js'), 'files/name-chars', 'a.min.js').actual, 'a.min.js');
    assert.deepEqual(rulesAt(r.diagnostics, 'src/v1.0/index.html'), []);
    assert.equal(r.diagnostics.length, 2, summarize(r.diagnostics));
  });

  test('TEST-53 a.bak -> no U2 files/* diagnostic (files/junk is #10); it stays an asset', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'a.bak': 'x' });
    for (const id of U2_FILES_RULES) assert.equal(byRule(r.diagnostics, id).length, 0, id);
    assert.equal(byRule(r.diagnostics, 'files/junk').length, 0, 'U2 does not produce files/junk');
    assert.deepEqual(snapshot(r.site.files)['a.bak'], noUrl('asset', 'a.bak'));
    assert.deepEqual(r.diagnostics, []);
  });
});

describe('files/parts-content (SPEC-15, REQ-006)', () => {
  test('_parts/logo.png, _parts/x.js, _parts/noext and _parts/sub/readme -> files/parts-content with the extension as actual', async (t) => {
    const r = await resolveTree(t, {
      'layout.html': OUTER,
      '_parts/logo.png': 'x',
      '_parts/x.js': 'x',
      '_parts/noext': 'x',
      '_parts/sub/readme': 'x',
      '_parts/x.svg': '<svg/>',
      '_parts/nav.html': PAGE,
      '_parts/nav.css': 'a{}',
    });
    const got = byRule(r.diagnostics, 'files/parts-content').map((d) => [d.locations[0]?.file, d.actual, d.expected]).sort();
    assert.deepEqual(got, [
      ['src/_parts/logo.png', '.png', '.html or .css'],
      ['src/_parts/noext', '', '.html or .css'],
      ['src/_parts/sub/readme', '', '.html or .css'],
      ['src/_parts/x.js', '.js', '.html or .css'],
      ['src/_parts/x.svg', '.svg', '.html or .css'],
    ]);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_parts/x.js'), ['files/parts-content', 'js/entry-policy']);
    assert.equal(byRule(r.diagnostics, 'files/parts-content').every((d) => d.stage === 'source'), true);
  });

  test('a file matching several rules gets all of them: _parts/Logo.PNG -> files/name-chars and files/parts-content', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '_parts/Logo.PNG': 'x', '_parts/x.HTML': 'x' });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_parts/Logo.PNG'), ['files/name-chars', 'files/parts-content']);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_parts/x.HTML'), ['files/name-chars', 'files/parts-content']);
  });

  test('folders below _parts are not reported; docs/_parts/ is not a parts folder (its html are pages)', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '_parts/sub/nav.html': PAGE, 'docs/_parts/x.html': PAGE, 'docs/_parts/logo.png': 'x' });
    assert.equal(byRule(r.diagnostics, 'files/parts-content').length, 0, summarize(r.diagnostics));
    const snap = snapshot(r.site.files);
    assert.deepEqual(snap['_parts/sub/nav.html'], noUrl('part', null));
    assert.deepEqual(snap['docs/_parts/x.html'], page('/docs/_parts/x/', 'docs/_parts/x/index.html'));
    assert.deepEqual(snap['docs/_parts/logo.png'], noUrl('asset', 'docs/_parts/logo.png'));
    assert.deepEqual(rulesAt(r.diagnostics, 'src/docs/_parts'), ['files/reserved-dir']);
  });
});

describe('the files/junk exemption (REQ-007, AC-8)', () => {
  test('AC-8 a.bak and Guide.html~ yield no U2 files/* diagnostic', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'a.bak': 'x', 'Guide.html~': PAGE, '_x.tmp': 'x', 'A.SWP': 'x', 'x.orig': 'x' });
    for (const id of U2_FILES_RULES) assert.equal(byRule(r.diagnostics, id).length, 0, `${id}: ${summarize(r.diagnostics)}`);
    assert.deepEqual(r.diagnostics, []);
  });

  test("AC-8 with rules { 'files/junk': 'off' } Guide.html~ yields files/name-chars", async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'Guide.html~': PAGE }, { rules: { 'files/junk': 'off' } });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/Guide.html~'), ['files/name-chars']);
  });

  test('a path in the allow list of files/junk is not junk-matched', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'Guide.html~': PAGE }, { rules: { 'files/junk': { level: 'strict', allow: ['Guide.html~'] } } });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/Guide.html~'), ['files/name-chars']);
  });

  test('allow matches the full srcDir-relative path, not the base name', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'docs/Guide.html~': PAGE }, { rules: { 'files/junk': { allow: ['Guide.html~'] } } });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/docs/Guide.html~'), []);
  });

  test('a non-array allow counts as an empty list; a level value keeps the rule on', async (t) => {
    const a = await resolveTree(t, { 'layout.html': OUTER, 'Guide.html~': PAGE }, { rules: { 'files/junk': { allow: 'Guide.html~' } } });
    assert.deepEqual(rulesAt(a.diagnostics, 'src/Guide.html~'), []);
    const b = await resolveTree(t, { 'layout.html': OUTER, 'Guide.html~': PAGE }, { rules: { 'files/junk': 'relaxed' } });
    assert.deepEqual(rulesAt(b.diagnostics, 'src/Guide.html~'), []);
  });

  test('_parts/a.bak gets no files/parts-content; it stays listed with its normal kind', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '_parts/a.bak': 'x' });
    assert.equal(byRule(r.diagnostics, 'files/parts-content').length, 0);
    assert.deepEqual(snapshot(r.site.files)['_parts/a.bak'], noUrl('asset', '_parts/a.bak'));
  });

  test('a junk asset does not collide: (g)/a.bak + a.bak -> no files/route-conflict', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '(g)/a.bak': 'x', 'a.bak': 'x' });
    assert.equal(byRule(r.diagnostics, 'files/route-conflict').length, 0);
  });

  test('isJunkMatched: suffixes are ASCII case-insensitive; other endings are not junk', () => {
    const config = siteConfig('/p');
    for (const p of ['a~', 'a.swp', 'a.SWP', 'a.bak', 'a.Bak', 'a.orig', 'a.tmp', 'docs/x.TMP', '.bak.bak']) assert.equal(isJunkMatched(config, p), true, p);
    for (const p of ['a.swp.html', 'a.baks', 'bak', 'a-bak', 'a.tmpl', 'tmp']) assert.equal(isJunkMatched(config, p), false, p);
  });

  test("isJunkMatched: 'off' and allow disable the match; other rule values keep it", () => {
    const at = (rules: EffectiveConfig['rules']) => isJunkMatched(siteConfig('/p', { rules }), 'x.bak');
    assert.equal(at({ 'files/junk': 'off' }), false);
    assert.equal(at({ 'files/junk': { allow: ['x.bak'] } }), false);
    assert.equal(at({ 'files/junk': { allow: ['y.bak'] } }), true);
    assert.equal(at({ 'files/junk': { allow: 'x.bak' } }), true);
    assert.equal(at({ 'files/junk': 'strict' }), true);
    assert.equal(at({ 'files/other': 'off' }), true);
    assert.equal(at({}), true);
  });
});

describe('classifyFiles, pure (REQ-006, REQ-008)', () => {
  // One input per call, so each case is judged on its own (C-1 to C-7).
  const classifyFile = (config: EffectiveConfig, path: string, bytes: Uint8Array) => {
    const r = classifyFiles(config, [{ path, bytes }]);
    assert.equal(r.files.length, 1, path);
    return { file: r.files[0] as SourceFile, diagnostics: r.diagnostics, junkMatched: r.junkMatched.has(path) };
  };
  const config = siteConfig('/p');
  const bytes = new TextEncoder().encode(PAGE);

  test('kinds, urls and diagnostics for names that need no file system', () => {
    const cases: [string, Row, string[]][] = [
      ['index.html', page('/', 'index.html'), []],
      ['(g)/index.html', page('/', 'index.html'), []],
      ['(g)/(h)/docs/index.html', page('/docs/', 'docs/index.html'), []],
      ['docs/(g)/index.html', page('/docs/', 'docs/index.html'), []],
      ['docs/index.htm', noUrl('asset', 'docs/index.htm'), []],
      ['404.html', noUrl('error-page', '404.html'), []],
      ['599.html', noUrl('error-page', '599.html'), []],
      ['docs/404.html', page('/docs/404/', 'docs/404/index.html'), ['files/error-page-place']],
      ['٤٠٤.html', page('/٤٠٤/', '٤٠٤/index.html'), []],
      ['_parts/layout.html', noUrl('part', null), []],
      ['docs/layout.html', noUrl('layout', null), []],
      ['(g)/layout.html', noUrl('layout', null), []],
      ['_parts/(g)/x.png', noUrl('asset', '_parts/(g)/x.png'), ['files/parts-content']],
      ['(g)/_parts/x.png', noUrl('asset', '_parts/x.png'), []],
      ['(g)', noUrl('asset', '(g)'), []],
      ['(g)/x/(h)', noUrl('asset', 'x/(h)'), []],
    ];
    for (const [path, expected, rules] of cases) {
      const c = classifyFile(config, path, bytes);
      assert.equal(c.file.path, path);
      assert.deepEqual(row(c.file), expected, path);
      assert.deepEqual(c.diagnostics.map((d) => d.ruleId).sort(), rules, path);
      assert.equal(c.junkMatched, false, path);
      assert.equal(c.file.bytes, bytes, `${path}: the walk's buffer itself`);
    }
  });

  test('a junk-matched file is classified normally but gets no files/* placement diagnostic', () => {
    const a = classifyFile(config, '_parts/a.bak', bytes);
    assert.equal(a.junkMatched, true);
    assert.deepEqual(a.diagnostics, []);
    assert.deepEqual(row(a.file), noUrl('asset', '_parts/a.bak'));
  });
});
