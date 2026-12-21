/*
 * TEST-20 (SPEC-25, SPEC-26): automatic stylesheet and script links in the specified
 * order, content-hashed output URLs, and the CSS/JS output set. Fixture `emit-links`
 * (globalCss ["layout.css", "g.css"], globalJs ["app.js"], pageJs ["guide/x.html"])
 * plus scratch-tree edges.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { summarize } from './helpers/assert.ts';
import { fileBytes, fileText, hash16, headOf, outPaths, runFixture, runTree, type Run } from './helpers/compose.ts';
import { FIXTURES } from './helpers/layout.ts';

const SRC = join(FIXTURES, 'emit-links', 'src');

let cached: Promise<Run> | undefined;
function fixture(): Promise<Run> {
  cached ??= runFixture('emit-links');
  return cached;
}

/** `/_kumito/<name>.<h>.<ext>` of source `path` whose output equals its LF source text. */
function hashed(path: string): string {
  const text = readFileSync(join(SRC, ...path.split('/')), 'utf8');
  const base = path.split('/').pop()!;
  const dot = base.lastIndexOf('.');
  return `/_kumito/${base.slice(0, dot)}.${hash16(text)}${base.slice(dot)}`;
}

const css = (path: string) => `<link rel="stylesheet" href="${hashed(path)}">`;
const js = (path: string) => `<script defer="" src="${hashed(path)}"></script>`;

test('TEST-20: links and scripts close the head in order global -> outer layout -> inner layout -> parts (preorder, once) -> page, then global JS -> page JS', async () => {
  const run = await fixture();
  const head = headOf(fileText(run, 'guide/x/index.html'));
  const tail = css('layout.css') + css('g.css') + css('guide/layout.css') + css('_parts/p.css') + css('_parts/q.css') + css('guide/x.css') + js('app.js') + js('guide/x.js') + '</head>';
  assert.ok(head.endsWith(tail), `head must end with\n${tail}\ngot\n${head}`);
  assert.ok(head.includes('<meta property="og:title" content="X">' + css('layout.css')), 'links come right after the generated metas');
});

test('TEST-20: the CSS and JS URLs are /_kumito/<name>.<16 hex>.<ext>', async () => {
  const run = await fixture();
  const head = headOf(fileText(run, 'guide/x/index.html'));
  const urls = [...head.matchAll(/(?:href|src)="(\/_kumito\/[^"]+)"/g)].map((m) => m[1]!);
  assert.equal(urls.length, 8, summarize(urls));
  for (const url of urls) assert.match(url, /^\/_kumito\/[a-z0-9-]+\.[0-9a-f]{16}\.(css|js)$/);
});

test('TEST-20: a global CSS with the same name as the outer layout CSS is linked once, at its global position', async () => {
  const run = await fixture();
  for (const page of ['guide/x/index.html', 't/index.html', 'a/s/index.html']) {
    const head = headOf(fileText(run, page));
    assert.equal(head.split(css('layout.css')).length - 1, 1, page);
    assert.ok(head.indexOf(css('layout.css')) < head.indexOf(css('g.css')), page);
  }
});

test('TEST-20: a part used twice and nested is linked once, parent before child', async () => {
  const run = await fixture();
  const head = headOf(fileText(run, 'guide/x/index.html'));
  assert.equal(head.split(css('_parts/p.css')).length - 1, 1);
  assert.equal(head.split(css('_parts/q.css')).length - 1, 1);
});

test('TEST-20: the hash is the first 16 hex digits of SHA-256 of the output bytes', async () => {
  const run = await fixture();
  for (const path of outPaths(run).filter((p) => p.startsWith('_kumito/'))) {
    const m = /^_kumito\/[a-z0-9-]+\.([0-9a-f]{16})\.(css|js)$/.exec(path);
    assert.ok(m, path);
    assert.equal(m[1], hash16(fileBytes(run, path)), path);
  }
});

test('TEST-20: same name and same content in different folders become one output file', async () => {
  const run = await fixture();
  const s = outPaths(run).filter((p) => /^_kumito\/s\.[0-9a-f]{16}\.css$/.test(p));
  assert.deepEqual(s, [hashed('a/s.css').slice(1)]);
  assert.ok(fileText(run, 'a/s/index.html').includes(css('a/s.css')));
  assert.ok(fileText(run, 'b/s/index.html').includes(css('a/s.css')));
});

test('TEST-20: different names with the same content become two output files', async () => {
  const run = await fixture();
  const t = outPaths(run).filter((p) => /^_kumito\/t\.[0-9a-f]{16}\.css$/.test(p));
  const u = outPaths(run).filter((p) => /^_kumito\/u\.[0-9a-f]{16}\.css$/.test(p));
  assert.equal(t.length, 1);
  assert.equal(u.length, 1);
  assert.equal(t[0]!.split('.')[1], u[0]!.split('.')[1], 'same content, same hash');
});

test('TEST-20: CSS and JS are never output at their original paths; the output set is exactly the expected one', async () => {
  const run = await fixture();
  const paths = outPaths(run);
  for (const source of ['layout.css', 'g.css', 'app.js', 'guide/layout.css', 'guide/x.css', 'guide/x.js', '_parts/p.css', '_parts/q.css', 'a/s.css', 'b/s.css', 't.css', 'u.css']) {
    assert.equal(paths.includes(source), false, source);
  }
  const expected = [
    'a/s/index.html', 'b/s/index.html', 'guide/x/index.html', 't/index.html', 'u/index.html', 'sitemap.xml',
    ...['layout.css', 'g.css', 'app.js', 'guide/layout.css', 'guide/x.css', 'guide/x.js', '_parts/p.css', '_parts/q.css', 'a/s.css', 't.css', 'u.css'].map((p) => hashed(p).slice(1)),
  ];
  assert.deepEqual([...paths].sort(), [...expected].sort());
});

test('SPEC-26: output paths are unique and sorted by code point', async () => {
  const run = await fixture();
  const paths = outPaths(run);
  assert.equal(new Set(paths).size, paths.length);
  const sorted = [...paths].sort((a, b) => {
    const x = [...a].map((c) => c.codePointAt(0)!);
    const y = [...b].map((c) => c.codePointAt(0)!);
    for (let i = 0; i < Math.min(x.length, y.length); i += 1) if (x[i] !== y[i]) return x[i]! - y[i]!;
    return x.length - y.length;
  });
  assert.deepEqual(paths, sorted);
});

test('SPEC-25: a page not listed in pageJs gets no page script, but still gets global JS', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n', 'index.js': 'void 0;\n', 'app.js': 'void 1;\n' }, { globalJs: ['app.js'] });
  const head = headOf(fileText(run, 'index.html'));
  assert.equal((head.match(/<script/g) ?? []).length, 1, head);
  assert.match(head, /<script defer="" src="\/_kumito\/app\.[0-9a-f]{16}\.js"><\/script><\/head>$/);
  assert.equal(outPaths(run).some((p) => p.startsWith('_kumito/index.')), false, 'an unlinked page JS is not output');
});

test('SPEC-25: an error page gets no page script even when listed in pageJs', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>Home</title>\n<p>x</p>\n',
    '404.html': '<title>Gone</title>\n<p>x</p>\n',
    '404.js': 'void 0;\n',
  }, { pageJs: ['404.html'] });
  assert.doesNotMatch(fileText(run, '404.html'), /<script/);
});

test('SPEC-25: an unused CSS file is not output', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n', 'other.html': '<title>O</title>\n<p>o</p>\n', 'other.css': 'p{}\n' });
  assert.ok(outPaths(run).some((p) => /^_kumito\/other\.[0-9a-f]{16}\.css$/.test(p)), 'a page CSS is output');
  const run2 = await runTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n', '_parts/unused.html': '<p>u</p>', '_parts/unused.css': 'p{}\n' });
  assert.equal(outPaths(run2).some((p) => p.startsWith('_kumito/')), false, summarize(outPaths(run2)));
});

test('SPEC-25: parts in a layout come in preorder of the composed document', async (t) => {
  const run = await runTree(t, {
    'layout.html': '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n<kumito-include src="top"></kumito-include>\n<kumito-slot></kumito-slot>\n<kumito-include src="bottom"></kumito-include>\n</body>\n</html>\n',
    'index.html': '<title>Home</title>\n<kumito-include src="mid"></kumito-include>\n',
    '_parts/top.html': '<b>t</b>', '_parts/top.css': '.t{}\n',
    '_parts/mid.html': '<b>m</b>', '_parts/mid.css': '.m{}\n',
    '_parts/bottom.html': '<b>b</b>', '_parts/bottom.css': '.b{}\n',
    'index.css': '.i{}\n',
  });
  const names = [...headOf(fileText(run, 'index.html')).matchAll(/href="\/_kumito\/([a-z]+)\./g)].map((m) => m[1]);
  assert.deepEqual(names, ['top', 'mid', 'bottom', 'index']);
});

