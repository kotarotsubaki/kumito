/*
 * U2 layouts (issue #4): SPEC-18, SPEC-19, TEST-15, TEST-53 (layout part), REQ-012 to
 * REQ-014, AC-6, and the plan-review finding S1-1 of the previous attempt (a late explicit
 * `<html>` after implied content counts as `<html>`).
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { resolveLayouts } from '../src/site/layouts.ts';
import type { Diagnostic, SourceFile } from '../src/types.ts';
import { writeTree } from './helpers/layout.ts';
import { summarize } from './helpers/assert.ts';
import { assertRules, byRule, one, resolveAt, resolveTree, siteConfig, siteProject, whole, type Resolved, type Tree } from './helpers/site.ts';

const OUTER = '<!doctype html>\n<html lang="en">\n<head><title>%s</title></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n';
const INNER = '<section>\n<kumito-slot></kumito-slot>\n</section>\n';
const PAGE = '<p>x</p>\n';
const CATALOG_THREE = '<html>\n<head></head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n';
const BOM = '\uFEFF';

function pos(line: number, column: number) {
  return { line, column };
}

function inner(r: Resolved): Diagnostic[] {
  return byRule(r.diagnostics, 'core/inner-layout-document');
}

describe('TEST-15 layout chains (SPEC-18, SPEC-19, AC-6)', () => {
  const TREE: Tree = {
    'layout.html': OUTER,
    '(g)/layout.html': OUTER,
    'docs/layout.html': INNER,
    '(g)/a.html': PAGE,
    'docs/b.html': PAGE,
    '404.html': PAGE,
    'index.html': PAGE,
  };

  test('TEST-15 a page in the group gets only the group outer layout; others and the error page get the root one', async (t) => {
    const r = await resolveTree(t, TREE);
    assert.deepEqual(r.site.layoutsFor('(g)/a.html'), ['(g)/layout.html']);
    assert.deepEqual(r.site.layoutsFor('docs/b.html'), ['layout.html', 'docs/layout.html']);
    assert.deepEqual(r.site.layoutsFor('404.html'), ['layout.html']);
    assert.deepEqual(r.site.layoutsFor('index.html'), ['layout.html']);
    assert.deepEqual(r.diagnostics, [], summarize(r.diagnostics));
  });

  test('TEST-15 a <body> in an inner layout -> one core/inner-layout-document at the tag', async (t) => {
    const r = await resolveTree(t, { ...TREE, 'docs/layout.html': '<section>\n<body>\n<kumito-slot></kumito-slot>\n</section>\n' });
    assertRules(r.diagnostics, ['core/inner-layout-document'], 'inner body');
    const d = one(r.diagnostics, 'core/inner-layout-document', 'inner body');
    assert.deepEqual(d.locations, [{ file: 'src/docs/layout.html', start: pos(2, 1), end: pos(2, 7) }]);
    assert.equal(d.actual, null);
    assert.equal(d.expected, null);
    assert.equal(d.stage, 'source');
    assert.equal(d.severity, 'error');
    assert.deepEqual(r.site.layoutsFor('docs/b.html'), ['layout.html', 'docs/layout.html'], 'the layout still applies');
  });

  test('TEST-15 without the root layout every page outside (g) and the error page get core/no-outer-layout', async (t) => {
    const { 'layout.html': _removed, ...rest } = TREE;
    const r = await resolveTree(t, rest);
    const got = byRule(r.diagnostics, 'core/no-outer-layout');
    assert.deepEqual(got.map((d) => d.locations[0]?.file).sort(), ['src/404.html', 'src/docs/b.html', 'src/index.html']);
    for (const d of got) {
      assert.deepEqual(d.locations, [whole(d.locations[0]?.file as string)]);
      assert.equal(d.stage, 'site');
      assert.equal(d.actual, null);
      assert.equal(d.expected, null);
    }
    assertRules(r.diagnostics, ['core/no-outer-layout', 'core/no-outer-layout', 'core/no-outer-layout'], 'no root');
    for (const p of ['404.html', 'docs/b.html', 'index.html']) assert.deepEqual(r.site.layoutsFor(p), [], p);
    assert.deepEqual(r.site.layoutsFor('(g)/a.html'), ['(g)/layout.html']);
  });

  test('an error page never uses a group outer layout', async (t) => {
    const r = await resolveTree(t, { '(g)/layout.html': OUTER, '404.html': PAGE, '(g)/a.html': PAGE });
    assert.deepEqual(byRule(r.diagnostics, 'core/no-outer-layout').map((d) => d.locations[0]?.file), ['src/404.html']);
    assert.deepEqual(r.site.layoutsFor('404.html'), []);
  });

  test('an error page gets only the root outer layout, even with root-level inner layouts elsewhere', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'docs/layout.html': INNER, '404.html': PAGE, '500.html': PAGE });
    assert.deepEqual(r.site.layoutsFor('404.html'), ['layout.html']);
    assert.deepEqual(r.site.layoutsFor('500.html'), ['layout.html']);
  });
});

describe('TEST-53 and deeper chains (SPEC-19)', () => {
  test('TEST-53 docs/(g)/layout.html with <html>: pages under it get only that outer layout', async (t) => {
    const r = await resolveTree(t, {
      'layout.html': OUTER,
      'docs/layout.html': INNER,
      'docs/(g)/layout.html': OUTER,
      'docs/(g)/p.html': PAGE,
      'docs/q.html': PAGE,
    });
    assert.deepEqual(r.site.layoutsFor('docs/(g)/p.html'), ['docs/(g)/layout.html']);
    assert.deepEqual(r.site.layoutsFor('docs/q.html'), ['layout.html', 'docs/layout.html']);
    assert.deepEqual(r.diagnostics, [], summarize(r.diagnostics));
  });

  test('inner layouts inside a group outer layout apply from outer to inner', async (t) => {
    const r = await resolveTree(t, {
      'layout.html': OUTER,
      'docs/layout.html': INNER,
      'docs/(g)/layout.html': OUTER,
      'docs/(g)/sub/layout.html': INNER,
      'docs/(g)/sub/deep/layout.html': INNER,
      'docs/(g)/sub/deep/p.html': PAGE,
      'docs/(g)/sub/q.html': PAGE,
    });
    assert.deepEqual(r.site.layoutsFor('docs/(g)/sub/deep/p.html'), ['docs/(g)/layout.html', 'docs/(g)/sub/layout.html', 'docs/(g)/sub/deep/layout.html']);
    assert.deepEqual(r.site.layoutsFor('docs/(g)/sub/q.html'), ['docs/(g)/layout.html', 'docs/(g)/sub/layout.html']);
  });

  test('a chain skips folders without a layout', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'docs/layout.html': INNER, 'docs/api/layout.html': INNER, 'docs/api/v2/x/p.html': PAGE });
    assert.deepEqual(r.site.layoutsFor('docs/api/v2/x/p.html'), ['layout.html', 'docs/layout.html', 'docs/api/layout.html']);
  });

  test('(a)/(b)/layout.html is an outer layout; the innermost outer layout wins', async (t) => {
    const r = await resolveTree(t, {
      'layout.html': OUTER,
      '(a)/layout.html': OUTER,
      '(a)/(b)/layout.html': OUTER,
      '(a)/(b)/p.html': PAGE,
      '(a)/q.html': PAGE,
      '(a)/(c)/r.html': PAGE,
    });
    assert.deepEqual(r.site.layoutsFor('(a)/(b)/p.html'), ['(a)/(b)/layout.html']);
    assert.deepEqual(r.site.layoutsFor('(a)/q.html'), ['(a)/layout.html']);
    assert.deepEqual(r.site.layoutsFor('(a)/(c)/r.html'), ['(a)/layout.html']);
    assert.deepEqual(r.diagnostics, [], summarize(r.diagnostics));
  });

  test('a group layout without <html> is an inner layout; a <body> in it is reported', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '(g)/layout.html': '<body>\n<kumito-slot></kumito-slot>\n</body>\n', '(g)/a.html': PAGE });
    assert.deepEqual(r.site.layoutsFor('(g)/a.html'), ['layout.html', '(g)/layout.html']);
    assertRules(r.diagnostics, ['core/inner-layout-document'], 'group inner');
    assert.deepEqual(one(r.diagnostics, 'core/inner-layout-document', 'group inner').locations, [{ file: 'src/(g)/layout.html', start: pos(1, 1), end: pos(1, 7) }]);
  });

  test('a plain group layout without <html> and without the root -> core/no-outer-layout for its pages', async (t) => {
    const r = await resolveTree(t, { '(g)/layout.html': INNER, '(g)/a.html': PAGE });
    assert.deepEqual(byRule(r.diagnostics, 'core/no-outer-layout').map((d) => d.locations[0]?.file), ['src/(g)/a.html']);
    assert.deepEqual(r.site.layoutsFor('(g)/a.html'), []);
  });

  test('a layout with <html> in an ordinary folder is inner: the catalog example gives 3 at html, head and body', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'docs/layout.html': CATALOG_THREE, 'docs/a.html': PAGE });
    assert.deepEqual(
      inner(r).map((d) => d.locations),
      [
        [{ file: 'src/docs/layout.html', start: pos(1, 1), end: pos(1, 7) }],
        [{ file: 'src/docs/layout.html', start: pos(2, 1), end: pos(2, 7) }],
        [{ file: 'src/docs/layout.html', start: pos(3, 1), end: pos(3, 7) }],
      ].sort((a, b) => (a[0] as { start: { line: number } }).start.line - (b[0] as { start: { line: number } }).start.line),
    );
    assert.deepEqual(r.site.layoutsFor('docs/a.html'), ['layout.html', 'docs/layout.html']);
  });

  test('_parts/layout.html is a part: never a layout, never scanned', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '_parts/layout.html': CATALOG_THREE, 'index.html': PAGE });
    assert.deepEqual(r.site.layoutsFor('index.html'), ['layout.html']);
    assert.deepEqual(r.diagnostics, []);
  });

  test('layoutsFor returns [] for non-pages and unknown paths, and a fresh array each time', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'index.html': PAGE, 'x.css': 'a{}', '_parts/nav.html': PAGE, 'img.png': 'x' });
    for (const p of ['x.css', 'layout.html', '_parts/nav.html', 'img.png', 'missing.html', '', '/index.html']) assert.deepEqual(r.site.layoutsFor(p), [], p);
    const first = r.site.layoutsFor('index.html');
    first.push('mutated');
    first.length = 0;
    assert.deepEqual(r.site.layoutsFor('index.html'), ['layout.html']);
    assert.notEqual(r.site.layoutsFor('index.html'), r.site.layoutsFor('index.html'));
  });
});

describe('core/outer-layout-document and "has <html>" (REQ-012, S1-1 late <html>)', () => {
  async function rootLayout(t: Parameters<typeof resolveTree>[0], text: string | Uint8Array): Promise<Resolved> {
    return resolveTree(t, { 'layout.html': text, 'index.html': PAGE });
  }

  test('a root layout without <html> -> one core/outer-layout-document at 1:1; it still applies', async (t) => {
    const r = await rootLayout(t, '<main>\n<kumito-slot></kumito-slot>\n</main>\n');
    assertRules(r.diagnostics, ['core/outer-layout-document'], 'no html');
    const d = one(r.diagnostics, 'core/outer-layout-document', 'no html');
    assert.deepEqual(d.locations, [whole('src/layout.html')]);
    assert.equal(d.stage, 'source');
    assert.equal(d.actual, null);
    assert.equal(d.expected, null);
    assert.deepEqual(r.site.layoutsFor('index.html'), ['layout.html']);
    assert.equal(byRule(r.diagnostics, 'core/no-outer-layout').length, 0);
  });

  const ROOT_WITH_HTML = [
    '<!doctype html>\n<html lang="en">\n<title>%s</title>\n<kumito-slot></kumito-slot>\n</html>\n',
    '<div></div><html>',
    '<body><html lang="en">',
    '<title>t</title>\n<html>',
    '<!doctype html><HTML lang=en>',
    `${BOM}<html>`,
    '<!-- c -->\n<html>',
  ];
  for (const text of ROOT_WITH_HTML) {
    test(`root layout ${JSON.stringify(text)} has <html>: no core/outer-layout-document`, async (t) => {
      const r = await rootLayout(t, text);
      assert.equal(byRule(r.diagnostics, 'core/outer-layout-document').length, 0, summarize(r.diagnostics));
    });
  }

  const ROOT_WITHOUT_HTML = [
    '<main><kumito-slot></kumito-slot></main>',
    '<!-- <html> -->\n<main></main>',
    '<textarea><html></textarea>',
    '<title><html></title>',
    '<script>"<html>"</script>',
    '',
    '<htmlx>',
    '</html>',
  ];
  for (const text of ROOT_WITHOUT_HTML) {
    test(`root layout ${JSON.stringify(text)} has no <html>: core/outer-layout-document`, async (t) => {
      const r = await rootLayout(t, text);
      assert.equal(byRule(r.diagnostics, 'core/outer-layout-document').length, 1, summarize(r.diagnostics));
    });
  }

  test('a late explicit <html> makes a group layout outer: docs/(g) chain is only that layout, no inner diagnostic', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, 'docs/layout.html': INNER, 'docs/(g)/layout.html': '<div></div><html>', 'docs/(g)/p.html': PAGE });
    assert.deepEqual(r.site.layoutsFor('docs/(g)/p.html'), ['docs/(g)/layout.html']);
    assert.equal(inner(r).length, 0, summarize(r.diagnostics));
  });

  test('the same late-<html> group layout with no root layout is still outer: no core/no-outer-layout', async (t) => {
    const r = await resolveTree(t, { 'docs/(g)/layout.html': '<div></div><html>', 'docs/(g)/p.html': PAGE });
    assert.equal(byRule(r.diagnostics, 'core/no-outer-layout').length, 0, summarize(r.diagnostics));
    assert.deepEqual(r.site.layoutsFor('docs/(g)/p.html'), ['docs/(g)/layout.html']);
  });

  for (const text of ['<main><kumito-slot></kumito-slot></main>', '<textarea><html></textarea>', '<title><html></title>', '<!-- <html> -->']) {
    test(`a group layout ${JSON.stringify(text)} has no <html>: it is an inner layout with no hits`, async (t) => {
      const r = await resolveTree(t, { 'layout.html': OUTER, '(g)/layout.html': text, '(g)/p.html': PAGE });
      assert.deepEqual(r.site.layoutsFor('(g)/p.html'), ['layout.html', '(g)/layout.html']);
      assert.equal(inner(r).length, 0, summarize(r.diagnostics));
    });
  }

  test('Y-2: a root layout has <html> exactly when the document tokenizer yields an html start tag', () => {
    // Pure over resolveLayouts: a root layout without an html start-tag token gets one
    // core/outer-layout-document, and one with it gets none (REQ-012).
    const hasHtmlStartTag = (text: string): boolean => {
      const bytes = new TextEncoder().encode(text);
      const layout: SourceFile = { path: 'layout.html', kind: 'layout', outPath: null, bytes, text };
      const r = resolveLayouts(siteConfig('/p'), [layout]);
      const outer = r.diagnostics.filter((d) => d.ruleId === 'core/outer-layout-document');
      assert.ok(outer.length <= 1, `${JSON.stringify(text)}: ${summarize(r.diagnostics)}`);
      return outer.length === 0;
    };
    const yes = ['<html>', '<!doctype html><html lang="en">', '<div></div><html>', '<body><html lang="en">', '<title>t</title>\n<html>', '<HTML>', '<!doctype html><HTML lang=en>', '<p>a</p>\n\n<html class="x">'];
    const no = ['<main><kumito-slot></kumito-slot></main>', '<!-- <html> -->', '<textarea><html></textarea>', '<title><html></title>', '', '</html>', '<htmlx>', '<script>"<html>"</script>', '<style><html></style>', 'text <html'];
    for (const s of yes) assert.equal(hasHtmlStartTag(s), true, s);
    for (const s of no) assert.equal(hasHtmlStartTag(s), false, s);
  });
});

describe('core/inner-layout-document counts (REQ-013)', () => {
  const COUNTS: [string, number][] = [
    ['<section><body></section>', 1],
    [CATALOG_THREE, 3],
    ['<!-- <body> -->', 0],
    ['<textarea><body></textarea>', 0],
    ['<script>"<body>"</script>', 0],
    ['</body></html></head>', 0],
    ['<noscript><body></noscript>', 1],
    ['<template><body></template>', 1],
    ['<svg><title><body></title></svg>', 1],
    ['<math><mi><body></mi></math>', 1],
    ['<title><body></title>', 0],
    ['<style><body></style>', 0],
    ['<xmp><body></xmp>', 0],
    ['<iframe><body></iframe>', 0],
    ['<noembed><body></noembed>', 0],
    ['<plaintext><body>', 0],
    ['<svg><![CDATA[<body>]]></svg>', 0],
    ['<BODY>', 1],
    ['<Head>', 1],
    ['<body><body>', 2],
    ['<html><html>', 2],
    ['<bodyx><headx><htmlx>', 0],
    ['<section>\n<kumito-slot></kumito-slot>\n</section>\n', 0],
    ['', 0],
  ];
  for (const [text, count] of COUNTS) {
    test(`inner layout ${JSON.stringify(text)} -> ${count}`, async (t) => {
      const r = await resolveTree(t, { 'layout.html': OUTER, 'docs/layout.html': text, 'docs/a.html': PAGE });
      assert.equal(inner(r).length, count, summarize(r.diagnostics));
      for (const d of inner(r)) assert.equal(d.locations[0]?.file, 'src/docs/layout.html');
    });
  }
});

describe('core/inner-layout-document positions in the stored file (REQ-013, AC-6)', () => {
  const CASES: [string, string | Uint8Array, [number, number, number, number]][] = [
    ['at the start', '<body>', [1, 1, 1, 7]],
    ['after CRLF', 'a\r\n<body>', [2, 1, 2, 7]],
    ['after a lone CR (not a line break)', 'a\r<body>', [1, 3, 1, 9]],
    ['after an emoji (one code point)', '😀<body>', [1, 2, 1, 8]],
    ['after CJK text', 'あい\n  <body>', [2, 3, 2, 9]],
    ['with attributes', '<body class="x">', [1, 1, 1, 17]],
    ['spanning lines', '<body\nclass="x">', [1, 1, 2, 11]],
    ['after a BOM', `${BOM}<body>`, [1, 2, 1, 8]],
    ['on a later line of a file with a BOM', `${BOM}a\r\n<body>`, [2, 1, 2, 7]],
    ['after an invalid byte (one replacement code point)', new Uint8Array([0xff, ...new TextEncoder().encode('<body>')]), [1, 2, 1, 8]],
  ];
  for (const [name, text, [sl, sc, el, ec]] of CASES) {
    test(`a <body> ${name} -> ${sl}:${sc} to ${el}:${ec}`, async (t) => {
      const r = await resolveTree(t, { 'layout.html': OUTER, 'docs/layout.html': text, 'docs/a.html': PAGE });
      const d = one(r.diagnostics, 'core/inner-layout-document', name);
      assert.deepEqual(d.locations, [{ file: 'src/docs/layout.html', start: pos(sl, sc), end: pos(el, ec) }]);
    });
  }

  test('a layout with a BOM and invalid bytes still has text null but its tags are found', async (t) => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x3c, 0x62, 0x6f, 0x64, 0x79, 0x3e, 0xff]);
    const r = await resolveTree(t, { 'layout.html': OUTER, 'docs/layout.html': bytes, 'docs/a.html': PAGE });
    assert.equal(r.site.files.find((f) => f.path === 'docs/layout.html')?.text, null);
    assert.deepEqual(one(r.diagnostics, 'core/inner-layout-document', 'bom+invalid').locations, [{ file: 'src/docs/layout.html', start: pos(1, 2), end: pos(1, 8) }]);
  });

  test('the location uses the configured srcDir', async (t) => {
    const { root } = siteProject(t, {});
    writeTree(root, { 'site/pages/layout.html': OUTER, 'site/pages/docs/layout.html': '<body>', 'site/pages/docs/a.html': PAGE });
    const r = await resolveAt(root, { srcDir: 'site/pages' });
    assert.deepEqual(one(r.diagnostics, 'core/inner-layout-document', 'srcDir').locations, [{ file: 'site/pages/docs/layout.html', start: pos(1, 1), end: pos(1, 7) }]);
  });
});
