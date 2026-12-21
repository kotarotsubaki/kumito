/*
 * TEST-47 (SPEC-63, SPEC-29): the exact output bytes. Fixture `emit-base` is compared with
 * the hand-checked files in test/fixtures/emit-base/expected/; scratch-tree edges cover
 * CRLF sources, disable comments at the first and last line, and unparsable CSS and JS.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { summarize } from './helpers/assert.ts';
import { fileBytes, fileText, hash16, hashedPath, outPaths, runFixture, runTree, type Run } from './helpers/compose.ts';
import { FIXTURES } from './helpers/layout.ts';

const BASE = join(FIXTURES, 'emit-base');
const expected = (path: string) => readFileSync(join(BASE, 'expected', ...path.split('/')));
const CSS_PATH = `_kumito/index.${hash16(expected('index.css'))}.css`;

let cached: Promise<Run> | undefined;
function fixture(): Promise<Run> {
  cached ??= runFixture('emit-base');
  return cached;
}

for (const path of ['index.html', 'a&b/index.html', '404.html', 'sitemap.xml']) {
  test(`TEST-47: ${path} matches expected/${path} byte for byte`, async () => {
    const run = await fixture();
    assert.equal(fileText(run, path), expected(path).toString('utf8'));
    assert.deepEqual(Buffer.from(fileBytes(run, path)), expected(path));
  });
}

test('TEST-47: the hashed CSS matches expected/index.css byte for byte (only the disable line changed)', async () => {
  const run = await fixture();
  assert.deepEqual(Buffer.from(fileBytes(run, CSS_PATH)), expected('index.css'));
});

test('TEST-47: HTML starts with <!DOCTYPE html> and no trailing newline is added', async () => {
  const run = await fixture();
  for (const path of ['index.html', 'a&b/index.html', '404.html']) {
    const html = fileText(run, path);
    assert.ok(html.startsWith('<!DOCTYPE html><html'), path);
    assert.ok(html.endsWith('</body></html>'), path);
    assert.equal((html.match(/<!DOCTYPE/gi) ?? []).length, 1, path);
  }
});

test('TEST-47: no whitespace between generated head elements', async () => {
  const run = await fixture();
  const html = fileText(run, 'index.html');
  assert.match(html, /<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="[^"]*"><meta name="referrer" content="strict-origin-when-cross-origin">\n/);
  assert.match(html, /\n<link rel="canonical" href="https:\/\/example\.com\/"><meta property="og:url" content="https:\/\/example\.com\/"><meta property="og:title" content="Home"><meta property="og:description" content="Base site"><link rel="stylesheet" href="\/_kumito\/index\.[0-9a-f]{16}\.css"><\/head>/);
});

test('TEST-47: ordinary comments remain; the disable comment line disappears with its line terminator', async () => {
  const run = await fixture();
  const html = fileText(run, 'index.html');
  assert.ok(html.includes('\n<!-- layout comment -->\n'));
  assert.doesNotMatch(html, /kumito-disable/);
  assert.ok(html.includes('<body>\n<main>'), 'line 8 of the layout is gone and line 7 keeps its LF');
});

test('TEST-47: CRLF in an asset is preserved', async () => {
  const run = await fixture();
  assert.deepEqual(Buffer.from(fileBytes(run, 'notes.txt')), Buffer.from('line one\r\nline two\r\n'));
});

test('TEST-47: the output set of the base fixture is exactly these files, sorted by code point', async () => {
  const run = await fixture();
  assert.deepEqual(outPaths(run), ['404.html', CSS_PATH, 'a&b/index.html', 'index.html', 'notes.txt', 'sitemap.xml']);
});

test('TEST-47: & in sitemap loc is &amp;', async () => {
  const run = await fixture();
  assert.ok(fileText(run, 'sitemap.xml').includes('<loc>https://example.com/a&amp;b/</loc>'));
});

// ---------------------------------------------------------------- edges

const HOME = '<title>Home</title>\n<p>x</p>\n';

function cssOut(run: Run): string {
  return fileText(run, hashedPath(run, /^_kumito\/index\.[0-9a-f]{16}\.css$/));
}
function jsOut(run: Run): string {
  return fileText(run, hashedPath(run, /^_kumito\/index\.[0-9a-f]{16}\.js$/));
}

test('SPEC-63 (1)(2): CRLF sources give LF output in HTML, CSS and JS', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>Home</title>\r\n<p>a\r\nb</p>\r\n',
    'index.css': 'a {\r\n  color: red;\r\n}\r\n',
    'index.js': 'const a = 1;\r\nconst b = 2;\r\n',
  }, { pageJs: ['index.html'] });
  assert.equal(fileText(run, 'index.html').includes('\r'), false);
  assert.ok(fileText(run, 'index.html').includes('<p>a\nb</p>'));
  assert.equal(cssOut(run), 'a {\n  color: red;\n}\n');
  assert.equal(jsOut(run), 'const a = 1;\nconst b = 2;\n');
});

test('SPEC-63 (2): a lone CR in CSS or JS is not a CRLF and stays', async (t) => {
  const run = await runTree(t, { 'index.html': HOME, 'index.css': 'a{}\rb{}\n', 'index.js': 'let a = 1;\rlet b = 2;\n' }, { pageJs: ['index.html'] });
  assert.equal(cssOut(run), 'a{}\rb{}\n');
  assert.equal(jsOut(run), 'let a = 1;\rlet b = 2;\n');
});

test('SPEC-63 (1): a CR written as a character reference is serialized by parse5 and kept', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p title="a&#13;b">x</p>\n' });
  assert.ok(fileText(run, 'index.html').includes('<p title="a\rb">x</p>'));
});

test('SPEC-63 (3): disable comments on the first and last line of CSS go with their own line only', async (t) => {
  const first = '/* kumito-disable-next-line css/x -- r */\na{}\n';
  const lastWithLf = 'a{}\n/* kumito-disable-next-line css/x -- r */\n';
  const lastNoLf = 'a{}\n/* kumito-disable-next-line css/x -- r */';
  const indented = 'a{}\n  \t/* kumito-disable-next-line css/x -- r */  \nb{}\n';
  for (const [source, want] of [[first, 'a{}\n'], [lastWithLf, 'a{}\n'], [lastNoLf, 'a{}\n'], [indented, 'a{}\nb{}\n']] as const) {
    const run = await runTree(t, { 'index.html': HOME, 'index.css': source });
    assert.equal(cssOut(run), want, JSON.stringify(source));
  }
});

test('SPEC-63 (3): disable comments on the first and last line of JS go with their own line only', async (t) => {
  const cases: [string, string][] = [
    ['/* kumito-disable-next-line js/x -- r */\nlet a = 1;\n', 'let a = 1;\n'],
    ['let a = 1;\n/* kumito-disable-next-line js/x -- r */\n', 'let a = 1;\n'],
    ['let a = 1;\n/* kumito-disable-next-line js/x -- r */', 'let a = 1;\n'],
    ['let a = 1;\r\n    /* kumito-disable-next-line js/x -- r */\r\nlet b = 2;\r\n', 'let a = 1;\nlet b = 2;\n'],
    ['let a = 1;\n// kumito-disable-next-line js/x -- r\nlet b = 2;\n', 'let a = 1;\nlet b = 2;\n'],
  ];
  for (const [source, want] of cases) {
    const run = await runTree(t, { 'index.html': HOME, 'index.js': source }, { pageJs: ['index.html'] });
    assert.equal(jsOut(run), want, JSON.stringify(source));
  }
});

test('SPEC-63 (3): a disable comment that is not alone on its line is removed without its line', async (t) => {
  const run = await runTree(t, { 'index.html': HOME, 'index.css': 'a{} /* kumito-disable-next-line css/x -- r */\nb{}\n' });
  const out = cssOut(run);
  assert.equal(out.includes('kumito-disable'), false, out);
  assert.equal(out, 'a{} \nb{}\n');
});

test('SPEC-63 (3): an HTML disable comment indented by spaces and tabs goes with its whole line', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<div>\n  \t<!-- kumito-disable-next-line html/x -- r -->\n  <p>x</p>\n</div>\n' });
  assert.ok(fileText(run, 'index.html').includes('<div>\n  <p>x</p>\n</div>'), fileText(run, 'index.html'));
});

test('SPEC-63 (3): an HTML disable comment on the last line of a page without a final LF', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n<!-- kumito-disable-next-line html/x -- r -->' });
  const html = fileText(run, 'index.html');
  assert.doesNotMatch(html, /kumito-disable/);
  assert.ok(html.includes('<p>x</p>\n\n\n\n</body>'), html);
});

test('SPEC-63 (2): a CSS file postcss cannot parse is output with only CRLF -> LF', async (t) => {
  const run = await runTree(t, { 'index.html': HOME, 'index.css': 'a { color: red;\r\nb { color: blue;\r\n' });
  assert.equal(cssOut(run), 'a { color: red;\nb { color: blue;\n');
});

test('SPEC-63 (2): CSS is not minified or reformatted', async (t) => {
  const source = '@media (min-width:1px){\n  a   {  color : RED  }\n}\n\n\n/* keep */\n';
  const run = await runTree(t, { 'index.html': HOME, 'index.css': source });
  assert.equal(cssOut(run), source);
});

test('SPEC-63 (4): asset bytes are copied unchanged, invalid UTF-8 included', async (t) => {
  const bytes = new Uint8Array([0xff, 0xfe, 0x0d, 0x0a, 0x0d, 0x00, 0x6b]);
  const run = await runTree(t, { 'index.html': HOME, 'data/blob.bin': bytes, 'doc.svg': '<svg>\r\n</svg>\r\n' });
  assert.deepEqual([...fileBytes(run, 'data/blob.bin')], [...bytes]);
  assert.equal(fileText(run, 'doc.svg'), '<svg>\r\n</svg>\r\n');
});

test('SPEC-63 (1): template and noscript content are serialized as elements', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<noscript><p>n</p></noscript><template><p>t</p></template>\n' });
  assert.ok(fileText(run, 'index.html').includes('<noscript><p>n</p></noscript><template><p>t</p></template>'), summarize(fileText(run, 'index.html')));
});
