/*
 * TEST-21 (SPEC-27) and the rewrite part of TEST-48 (SPEC-64): basePath is prepended
 * exactly once to site-internal references in HTML attributes of the SPEC-64 table, CSS
 * url()/image-set() and existing JS string literals; og:image becomes absolute; JS
 * literals naming a CSS/JS source become its hashed URL; CRLF becomes LF and disable
 * comments disappear. Fixture `emit-basepath` (basePath "/docs", CRLF sources) plus
 * scratch-tree edges.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarize } from './helpers/assert.ts';
import { fileBytes, fileText, hash16, hashedPath, headOf, outPaths, runFixture, runTree, type Run } from './helpers/compose.ts';

let cached: Promise<Run> | undefined;
function fixture(): Promise<Run> {
  cached ??= runFixture('emit-basepath');
  return cached;
}

const INDEX_CSS_OUT = 'body { background: url(/docs/img/a.png); }\n';
const A_CSS = '.a { color: red; }\n';
const INDEX_JS_HASH_INPUT = 'const guide = "/docs/guide/";\nconst css = "/a.css";\nconst y = "z";\nconst joined = "/x" + y;\n';

test('TEST-21: basePath /docs and source href="/docs/intro/" give /docs/docs/intro/', async () => {
  const run = await fixture();
  assert.ok(fileText(run, 'index.html').includes('<a href="/docs/docs/intro/">Intro</a>'));
});

test('TEST-21: CSS url(/img/a.png) becomes url(/docs/img/a.png) and nothing else changes', async () => {
  const run = await fixture();
  const path = hashedPath(run, /^_kumito\/index\.[0-9a-f]{16}\.css$/);
  assert.equal(fileText(run, path), INDEX_CSS_OUT);
  assert.equal(path, `_kumito/index.${hash16(INDEX_CSS_OUT)}.css`, 'hashed after basePath');
  assert.ok(headOf(fileText(run, 'index.html')).includes(`<link rel="stylesheet" href="/docs/_kumito/index.${hash16(INDEX_CSS_OUT)}.css">`));
});

test('TEST-21: no output text file has a CR or a kumito-disable', async () => {
  const run = await fixture();
  for (const f of run.result.files) {
    if (!/\.(html|css|js|xml)$/.test(f.path)) continue;
    const text = new TextDecoder().decode(f.bytes);
    assert.equal(text.includes('\r'), false, `${f.path} has a CR`);
    assert.equal(text.includes('kumito-disable'), false, `${f.path} has a disable comment`);
  }
});

test('TEST-21: disable-comment lines are removed with their line terminator in HTML', async () => {
  const run = await fixture();
  const html = fileText(run, 'index.html');
  // Layout line 8 and page line 3 go; what is left is <body>LF, then the page's LF after title and after meta.
  assert.match(html, /<body>\n\n\n<a href="\/docs\/docs\/intro\/">Intro<\/a>/, 'the layout and page disable lines are both gone');
});

test('TEST-48: href="/a/?q=1#x" becomes /docs/a/?q=1#x', async () => {
  const run = await fixture();
  assert.ok(fileText(run, 'index.html').includes('<a href="/docs/a/?q=1#x">A</a>'));
});

test('TEST-48: external, data and same-page references are left as written', async () => {
  const run = await fixture();
  const html = fileText(run, 'index.html');
  assert.ok(html.includes('<img src="//cdn.example/x.png" alt="">'));
  assert.ok(html.includes('<img src="data:image/png;base64,iVBORw0KGgo=" alt="">'));
  assert.ok(html.includes('<a href="#missing">Missing</a>'));
});

test('TEST-48: src="/img/a%20b.png" is rewritten with its escape kept, and the asset is output at img/a b.png', async () => {
  const run = await fixture();
  assert.ok(fileText(run, 'index.html').includes('<img src="/docs/img/a%20b.png" alt="">'));
  assert.deepEqual([...fileBytes(run, 'img/a b.png')], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 3]);
});

test('TEST-48: <link rel="icon" href="/favicon.ico"> in the layout head is rewritten', async () => {
  const run = await fixture();
  assert.ok(headOf(fileText(run, 'index.html')).includes('<link rel="icon" href="/docs/favicon.ico">'));
});

test('TEST-48: <form action="/search/"> is rewritten', async () => {
  const run = await fixture();
  assert.ok(fileText(run, 'index.html').includes('<form action="/docs/search/"><button>Go</button></form>'));
});

test('TEST-48: og:image /og.png becomes https://example.com/docs/og.png', async () => {
  const run = await fixture();
  assert.ok(headOf(fileText(run, 'index.html')).includes('<meta property="og:image" content="https://example.com/docs/og.png">'));
});

test('TEST-48: a link to the redirect source /old/ is rewritten like any internal link', async () => {
  const run = await fixture();
  assert.ok(fileText(run, 'index.html').includes('<a href="/docs/old/">Old</a>'));
});

test('TEST-48: JS "/guide/" -> "/docs/guide/", "/a.css" -> the hashed CSS URL, "/x" + y unchanged', async () => {
  const run = await fixture();
  const aCss = `_kumito/a.${hash16(A_CSS)}.css`;
  const expected = `const guide = "/docs/guide/";\nconst css = "/docs/${aCss}";\nconst y = "z";\nconst joined = "/x" + y;\n`;
  const path = `_kumito/index.${hash16(INDEX_JS_HASH_INPUT)}.js`;
  assert.equal(fileText(run, path), expected, summarize(outPaths(run)));
  assert.ok(outPaths(run).includes(aCss));
  assert.equal(fileText(run, aCss), A_CSS);
  assert.ok(headOf(fileText(run, 'index.html')).endsWith(`<script defer="" src="/docs/${path}"></script></head>`));
});

test('SPEC-27: canonical, og:url, sitemap and redirect pages include basePath', async () => {
  const run = await fixture();
  const head = headOf(fileText(run, 'index.html'));
  assert.ok(head.includes('<link rel="canonical" href="https://example.com/docs/"><meta property="og:url" content="https://example.com/docs/">'));
  assert.equal(
    fileText(run, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>https://example.com/docs/</loc></url>\n<url><loc>https://example.com/docs/a/</loc></url>\n<url><loc>https://example.com/docs/guide/</loc></url>\n</urlset>\n',
  );
  assert.ok(fileText(run, 'old/index.html').includes('<a href="https://example.com/docs/guide/">'));
});

test('SPEC-26: output paths never include the basePath', async () => {
  const run = await fixture();
  for (const p of outPaths(run)) assert.equal(p.startsWith('docs/'), false, p);
});

// ---------------------------------------------------------------- edges

const HOME = '<title>Home</title>\n<p>x</p>\n';

test('SPEC-27 / correction table: with basePath "" only the prepend is a no-op; og:image and JS hashed URLs still apply', async (t) => {
  const page = '<title>Home</title>\n<meta property="og:image" content="/og.png">\n<a href="/guide/">g</a>\n<img src="/img/a.png" srcset="/img/a.png 1x, /img/b.png 2x" alt="">\n<form action="/search/"></form>\n';
  const run = await runTree(t, {
    'layout.html': '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n<link rel="icon" href="/favicon.ico">\n</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n',
    'index.html': page,
    'index.css': 'body { background: url(/img/a.png); }\n',
    'index.js': 'const g = "/guide/";\nconst c = "/a.css";\n',
    'a.html': '<title>A</title>\n<p>a</p>\n',
    'a.css': A_CSS,
    'guide.html': '<title>G</title>\n<p>g</p>\n',
  }, { pageJs: ['index.html'] });
  const html = fileText(run, 'index.html');
  assert.ok(html.includes('<a href="/guide/">g</a>'));
  assert.ok(html.includes('<img src="/img/a.png" srcset="/img/a.png 1x, /img/b.png 2x" alt="">'));
  assert.ok(html.includes('<form action="/search/"></form>'));
  assert.ok(html.includes('<link rel="icon" href="/favicon.ico">'));
  assert.ok(html.includes('<meta property="og:image" content="https://example.com/og.png">'));
  assert.equal(fileText(run, hashedPath(run, /^_kumito\/index\.[0-9a-f]{16}\.css$/)), 'body { background: url(/img/a.png); }\n');
  const aCss = `_kumito/a.${hash16(A_CSS)}.css`;
  assert.equal(fileText(run, hashedPath(run, /^_kumito\/index\.[0-9a-f]{16}\.js$/)), `const g = "/guide/";\nconst c = "/${aCss}";\n`);
  assert.ok(outPaths(run).includes(aCss));
});

test('SPEC-64: srcset candidates are each rewritten, including a candidate without descriptors before a comma', async (t) => {
  const page = '<title>Home</title>\n<img srcset="/img/a.png 1x, /img/b.png 2x" alt="">\n<img srcset="/img/a.png, /img/b.png 2x" alt="">\n<picture><source srcset="https://x.example/a.png 1x, /c.png 2x"></picture>\n';
  const run = await runTree(t, { 'index.html': page }, { basePath: '/docs' });
  const html = fileText(run, 'index.html');
  assert.ok(html.includes('<img srcset="/docs/img/a.png 1x, /docs/img/b.png 2x" alt="">'), html);
  assert.ok(html.includes('<img srcset="/docs/img/a.png, /docs/img/b.png 2x" alt="">'), html);
  assert.ok(html.includes('<source srcset="https://x.example/a.png 1x, /docs/c.png 2x">'), html);
});

test('SPEC-64: every table row is rewritten; elements and attributes outside the table are not', async (t) => {
  const page = [
    '<title>Home</title>',
    '<a href="/a/">a</a><map><area href="/b/"></map>',
    '<img src="/i.png"><picture><source src="/s.png"></picture>',
    '<video src="/v.mp4" poster="/p.png"><track src="/t.vtt"></video><audio src="/au.mp3"></audio>',
    '<form action="/f/"><button formaction="/bf/">b</button><input formaction="/if/"></form>',
    '<div data-href="/x/"></div><iframe src="/frame/"></iframe><object data="/o/"></object><a ping="/ping/">p</a>',
    '<template><a href="/tpl/">t</a></template>',
    '<a href=" /ws/ ">w</a><a href="relative/">r</a><a href="mailto:a@example.com">m</a>',
    '',
  ].join('\n');
  const run = await runTree(t, { 'index.html': page }, { basePath: '/docs' });
  const html = fileText(run, 'index.html');
  for (const s of [
    'href="/docs/a/"', 'href="/docs/b/"', 'src="/docs/i.png"', 'src="/docs/s.png"', 'src="/docs/v.mp4" poster="/docs/p.png"',
    'src="/docs/t.vtt"', 'src="/docs/au.mp3"', 'action="/docs/f/"', 'formaction="/docs/bf/"', 'formaction="/docs/if/"',
    'data-href="/x/"', 'src="/frame/"', 'data="/o/"', 'ping="/ping/"', '<template><a href="/docs/tpl/">',
    'href=" /docs/ws/ "', 'href="relative/"', 'href="mailto:a@example.com"',
  ]) assert.ok(html.includes(s), `${s} in\n${html}`);
});

test('SPEC-64: og:image other than a site-internal reference is left as written', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>Home</title>\n<meta property="og:image" content="https://cdn.example/og.png">\n<p>x</p>\n',
    'b.html': '<title>B</title>\n<meta property="og:image" content="og.png">\n<p>x</p>\n',
  }, { basePath: '/docs' });
  assert.ok(fileText(run, 'index.html').includes('content="https://cdn.example/og.png"'));
  assert.ok(fileText(run, 'b/index.html').includes('<meta property="og:image" content="og.png">'));
});

test('SPEC-64: stylesheet links written by hand are not rewritten (html/no-manual-asset-link targets)', async (t) => {
  const run = await runTree(t, { 'index.html': '<title>Home</title>\n<link rel="stylesheet" href="/x.css">\n<p>x</p>\n' }, { basePath: '/docs' });
  assert.ok(fileText(run, 'index.html').includes('<link rel="stylesheet" href="/x.css">'));
});

test('SPEC-27: CSS url() and image-set() strings, quoted or not, get basePath; other values and bytes stay', async (t) => {
  const source = [
    '.a { background: url("/a.png"); }',
    ".b { background: url('/b.png') no-repeat; }",
    '.c { background: URL( /c.png ); }',
    '.d { background-image: image-set("/d.png" 1x, "/d2.png" 2x); }',
    '.e { background-image: -webkit-image-set("/e.png" 1x); }',
    '.f { background: url(data:image/png;base64,AA), url(https://x.example/f.png), url(rel.png), url(#f); }',
    '.g { content: "url(/not-a-url.png)"; } /* url(/comment.png) */',
    '@font-face { font-family: X; src: url(/font.woff2) format("woff2"); }',
    '@import url("/base.css");',
    '',
  ].join('\n');
  const expected = source
    .replace('url("/a.png")', 'url("/docs/a.png")')
    .replace("url('/b.png')", "url('/docs/b.png')")
    .replace('URL( /c.png )', 'URL( /docs/c.png )')
    .replace('image-set("/d.png" 1x, "/d2.png" 2x)', 'image-set("/docs/d.png" 1x, "/docs/d2.png" 2x)')
    .replace('-webkit-image-set("/e.png" 1x)', '-webkit-image-set("/docs/e.png" 1x)')
    .replace('url(/font.woff2)', 'url(/docs/font.woff2)')
    .replace('url("/base.css")', 'url("/docs/base.css")');
  const run = await runTree(t, { 'index.html': HOME, 'index.css': source }, { basePath: '/docs' });
  assert.equal(fileText(run, hashedPath(run, /^_kumito\/index\.[0-9a-f]{16}\.css$/)), expected);
});

test('SPEC-27: JS literals — single quotes, expressionless templates, assets, redirect sources; missing paths and expressions unchanged', async (t) => {
  const js = [
    "const a = '/guide/';",
    'const b = `/guide/`;',
    'const c = `/guide/${1}`;',
    'const d = "/img/a.png";',
    'const e = "/old/";',
    'const f = "/missing/";',
    'const g = "/guide/ ";',
    'const h = "/guide/?q=1#top";',
    'const i = "relative/";',
    '',
  ].join('\n');
  const expected = js
    .replace("'/guide/'", "'/docs/guide/'")
    .replace('`/guide/`;', '`/docs/guide/`;')
    .replace('"/img/a.png"', '"/docs/img/a.png"')
    .replace('"/old/"', '"/docs/old/"')
    .replace('"/guide/?q=1#top"', '"/docs/guide/?q=1#top"');
  const run = await runTree(t, {
    'index.html': HOME, 'guide.html': '<title>G</title>\n<p>g</p>\n', 'img/a.png': new Uint8Array([1]), 'app.js': js,
  }, { basePath: '/docs', globalJs: ['app.js'], redirects: { '/old/': '/guide/' } });
  assert.equal(fileText(run, hashedPath(run, /^_kumito\/app\.[0-9a-f]{16}\.js$/)), expected);
});

test('SPEC-26 / SPEC-64: a JS literal naming another JS source outputs it hashed; the referrer hash is taken before substitution', async (t) => {
  const app = 'const lib = "/lib.js";\n';
  const lib = 'const back = "/app.js";\n';
  const run = await runTree(t, { 'index.html': HOME, 'app.js': app, 'lib.js': lib }, { basePath: '/docs', globalJs: ['app.js'] });
  const libPath = `_kumito/lib.${hash16(lib)}.js`;
  const appPath = `_kumito/app.${hash16(app)}.js`;
  assert.ok(outPaths(run).includes(libPath), summarize(outPaths(run)));
  assert.equal(fileText(run, appPath), `const lib = "/docs/${libPath}";\n`);
  assert.equal(fileText(run, libPath), `const back = "/docs/${appPath}";\n`);
});

test('SPEC-64: a hashed-URL substitution keeps the query and fragment exactly as written', async (t) => {
  const app = 'const a = "/a.css?v=\\u0031#x";\nconst b = \'/a.css#top\';\n';
  const run = await runTree(t, { 'index.html': HOME, 'a.html': '<title>A</title>\n<p>a</p>\n', 'a.css': A_CSS, 'app.js': app }, { basePath: '/docs', globalJs: ['app.js'] });
  const aCss = `/docs/_kumito/a.${hash16(A_CSS)}.css`;
  assert.equal(fileText(run, hashedPath(run, /^_kumito\/app\.[0-9a-f]{16}\.js$/)), `const a = "${aCss}?v=\\u0031#x";\nconst b = '${aCss}#top';\n`);
});

test('SPEC-63 (2): a JS file acorn cannot parse is output with only CRLF -> LF', async (t) => {
  const app = 'const = "/guide/";\r\nlet x = 1;\r\n';
  const run = await runTree(t, { 'index.html': HOME, 'guide.html': '<title>G</title>\n<p>g</p>\n', 'app.js': app }, { basePath: '/docs', globalJs: ['app.js'] });
  assert.equal(fileText(run, hashedPath(run, /^_kumito\/app\.[0-9a-f]{16}\.js$/)), 'const = "/guide/";\nlet x = 1;\n');
});

test('SPEC-63 (3): a CSS disable comment alone on its line inside a declaration value is removed with its line', async (t) => {
  const css = 'body {\n  background:\n    /* kumito-disable-next-line css/x -- r */\n    url(/a.png);\n}\n';
  const run = await runTree(t, { 'index.html': HOME, 'index.css': css }, { basePath: '/docs' });
  assert.equal(fileText(run, hashedPath(run, /^_kumito\/index\.[0-9a-f]{16}\.css$/)), 'body {\n  background:\n    url(/docs/a.png);\n}\n');
});

test('SPEC-27: kumito-disable text that is not a disable comment stays', async (t) => {
  const run = await runTree(t, {
    'index.html': '<title>Home</title>\n<p>kumito-disable</p>\n<!-- note: kumito-disable is documented -->\n',
    'app.js': 'const label = "kumito-disable";\n',
  }, { globalJs: ['app.js'] });
  const html = fileText(run, 'index.html');
  assert.ok(html.includes('<p>kumito-disable</p>'));
  assert.ok(html.includes('<!-- note: kumito-disable is documented -->'));
  assert.equal(fileText(run, hashedPath(run, /^_kumito\/app\.[0-9a-f]{16}\.js$/)), 'const label = "kumito-disable";\n');
});

// ---------------------------------------------------------------- JS edit context and lookup (tests review T1, T2, T5, T6)

const APP_JS = /^_kumito\/app\.[0-9a-f]{16}\.js$/;

test('SPEC-64 / TEST-48: a string operand of a concatenation stays unchanged even when its target exists; standalone literals are rewritten', async (t) => {
  const app = [
    'const y = "z";',
    'const p = "/x" + y;',
    'const q = "/guide/" + y;',
    'const r = "/a.css" + y;',
    'const s = y + "/x";',
    'const o = ("/guide/") + y;',
    'const u = "/x";',
    'const v = "/guide/";',
    'const w = "/a.css";',
    '',
  ].join('\n');
  const run = await runTree(t, {
    'index.html': HOME,
    'guide.html': '<title>G</title>\n<p>g</p>\n',
    'x': new Uint8Array([0x78]),
    'a.css': A_CSS,
    'app.js': app,
  }, { basePath: '/docs', globalJs: ['app.js'] });
  const aCss = `_kumito/a.${hash16(A_CSS)}.css`;
  const expected = app
    .replace('const u = "/x";', 'const u = "/docs/x";')
    .replace('const v = "/guide/";', 'const v = "/docs/guide/";')
    .replace('const w = "/a.css";', `const w = "/docs/${aCss}";`);
  assert.equal(fileText(run, hashedPath(run, APP_JS)), expected);
  assert.ok(outPaths(run).includes('x'), 'the asset x exists in the output set');
  assert.equal(fileText(run, aCss), A_CSS);
});

test('SPEC-64 / SPEC-26: a JS literal naming a CSS or JS by its site path with group directories removed becomes the hashed URL', async (t) => {
  const lib = 'export const v = 1;\n';
  const app = 'const a = "/a.css";\nconst l = "/lib.js";\n';
  const run = await runTree(t, {
    'index.html': HOME,
    '(docs)/a.css': A_CSS,
    '(docs)/lib.js': lib,
    'app.js': app,
  }, { basePath: '/docs', globalJs: ['app.js'] });
  const aCss = `_kumito/a.${hash16(A_CSS)}.css`;
  const libJs = `_kumito/lib.${hash16(lib)}.js`;
  assert.ok(outPaths(run).includes(aCss), summarize(outPaths(run)));
  assert.ok(outPaths(run).includes(libJs), summarize(outPaths(run)));
  assert.equal(fileText(run, aCss), A_CSS);
  assert.equal(fileText(run, libJs), lib);
  assert.equal(fileText(run, hashedPath(run, APP_JS)), `const a = "/docs/${aCss}";\nconst l = "/docs/${libJs}";\n`);
  for (const p of outPaths(run)) assert.equal(p.includes('(docs)'), false, `no group directory in output path ${p}`);
});

test('SPEC-64: JS literals are not trimmed: "/a.css " and " /a.css" stay; "/a.css" becomes the hashed URL', async (t) => {
  const app = 'const a = "/a.css ";\nconst b = " /a.css";\nconst c = "/a.css";\nconst d = \'/a.css\t\';\n';
  const run = await runTree(t, { 'index.html': HOME, 'a.css': A_CSS, 'app.js': app }, { basePath: '/docs', globalJs: ['app.js'] });
  const aCss = `/docs/_kumito/a.${hash16(A_CSS)}.css`;
  assert.equal(fileText(run, hashedPath(run, APP_JS)), `const a = "/a.css ";\nconst b = " /a.css";\nconst c = "${aCss}";\nconst d = '/a.css\t';\n`);
});

test('SPEC-64: an expressionless template literal keeps its backticks and its raw query and fragment on hashed substitution', async (t) => {
  const lib = 'export const v = 1;\n';
  const app = 'const a = `/a.css?v=\\u0031#x`;\nconst b = `/lib.js#top`;\nconst c = `/a.css?q=a&b=%20#frag`;\n';
  const run = await runTree(t, { 'index.html': HOME, 'a.css': A_CSS, 'lib.js': lib, 'app.js': app }, { basePath: '/docs', globalJs: ['app.js'] });
  const aCss = `/docs/_kumito/a.${hash16(A_CSS)}.css`;
  const libJs = `/docs/_kumito/lib.${hash16(lib)}.js`;
  assert.equal(
    fileText(run, hashedPath(run, APP_JS)),
    `const a = \`${aCss}?v=\\u0031#x\`;\nconst b = \`${libJs}#top\`;\nconst c = \`${aCss}?q=a&b=%20#frag\`;\n`,
  );
});

// ---------------------------------------------------------------- code review iteration 2 (C1-1, C1-2, C1-3)

test('SPEC-64: an escaped ? or # delimiter keeps the raw tail, escape included, on hashed substitution in quotes and templates', async (t) => {
  const lib = 'export const v = 1;\n';
  // Script code (not a module), so legacy octal escapes parse.
  const app = [
    'const a = "/a.css\\u003fq=1";',
    "const b = '/a.css\\x23top';",
    'const c = `/a.css\\u{3F}x`;',
    'const d = "/a.css\\?x";',
    'const e = "/a.css\\043y";',
    'const f = `/lib.js\\u0023frag`;',
    "const g = '/lib.js\\x3Fv=2';",
    'const h = `/a.css\\x3f#z`;',
    'const i = "/a.css\\u{00023}k";',
    "const j = '/a.css\\077p';",
    'const k = "/a.css\\u003F";',
    '',
  ].join('\n');
  const run = await runTree(t, { 'index.html': HOME, 'a.css': A_CSS, 'lib.js': lib, 'app.js': app }, { basePath: '/docs', globalJs: ['app.js'] });
  const aCss = `/docs/_kumito/a.${hash16(A_CSS)}.css`;
  const libJs = `/docs/_kumito/lib.${hash16(lib)}.js`;
  const expected = [
    `const a = "${aCss}\\u003fq=1";`,
    `const b = '${aCss}\\x23top';`,
    `const c = \`${aCss}\\u{3F}x\`;`,
    `const d = "${aCss}\\?x";`,
    `const e = "${aCss}\\043y";`,
    `const f = \`${libJs}\\u0023frag\`;`,
    `const g = '${libJs}\\x3Fv=2';`,
    `const h = \`${aCss}\\x3f#z\`;`,
    `const i = "${aCss}\\u{00023}k";`,
    `const j = '${aCss}\\077p';`,
    `const k = "${aCss}\\u003F";`,
    '',
  ].join('\n');
  assert.equal(fileText(run, hashedPath(run, APP_JS)), expected);
});

test('SPEC-64: an escaped character that is not ? or # is not a delimiter; an escaped backslash before ? is not an escaped delimiter', async (t) => {
  // "/a.cssA" names /a.cssA and "/a.css\\?x" names /a.css\ (both missing), so they stay as written.
  const app = 'const a = "/a.css\\u0041";\nconst b = "/a.css\\\\?x";\nconst c = "/a.css\\u0040x";\n';
  const run = await runTree(t, { 'index.html': HOME, 'a.css': A_CSS, 'app.js': app }, { basePath: '/docs', globalJs: ['app.js'] });
  assert.equal(fileText(run, hashedPath(run, APP_JS)), app);
});

test('SPEC-64: a link with a .css/.js/.mjs href and a rel other than stylesheet, modulepreload or preload gets basePath; preload of those stays', async (t) => {
  const layout = [
    '<!doctype html>', '<html lang="en">', '<head>', '<title>%s</title>',
    '<link rel="prefetch" href="/lib/x.mjs">',
    '<link rel="alternate" href="/feed.css">',
    '<link rel="icon" href="/i.js?v=1">',
    '<link rel="preload" href="/x.js">',
    '<link rel="preload" href="/y.CSS#a">',
    '</head>', '<body>', '<kumito-slot></kumito-slot>', '</body>', '</html>', '',
  ].join('\n');
  const page = '<title>Home</title>\n<p>x</p>\n<link rel="prefetch" href="/p.js">\n<link rel="next" href="/n.css?q=1#f">\n<link rel="preload" as="fetch" href="/z.mjs">\n<link href="/plain.css">\n';
  const run = await runTree(t, { 'layout.html': layout, 'index.html': page }, { basePath: '/docs' });
  const html = fileText(run, 'index.html');
  const head = headOf(html);
  for (const want of [
    '<link rel="prefetch" href="/docs/lib/x.mjs">',
    '<link rel="alternate" href="/docs/feed.css">',
    '<link rel="icon" href="/docs/i.js?v=1">',
    '<link rel="preload" href="/x.js">',
    '<link rel="preload" href="/y.CSS#a">',
  ]) assert.ok(head.includes(want), `${want} in ${head}`);
  for (const want of [
    '<link rel="prefetch" href="/docs/p.js">',
    '<link rel="next" href="/docs/n.css?q=1#f">',
    '<link rel="preload" as="fetch" href="/z.mjs">',
    '<link href="/docs/plain.css">',
  ]) assert.ok(html.includes(want), `${want} in ${html}`);
});

test('SPEC-27 / SPEC-64: a canonical link outside an outer layout head gets basePath; in the root or group outer layout head it stays as written', async (t) => {
  const rootLayout = [
    '<!doctype html>', '<html lang="en">', '<head>', '<title>%s</title>',
    '<link rel="canonical" href="/rc/">',
    '<template><link rel="canonical" href="/rtc/"></template>',
    '<noscript><link rel="canonical" href="/rnc/"></noscript>',
    '</head>', '<body>',
    '<link rel="canonical" href="/lb/">',
    '<template><link rel="canonical" href="/btc/"></template>',
    '<kumito-include src="p"></kumito-include>',
    '<kumito-slot></kumito-slot>', '</body>', '</html>', '',
  ].join('\n');
  const groupLayout = [
    '<!doctype html>', '<html lang="en">', '<head>', '<title>%s</title>',
    '<link rel="CANONICAL" href="/gc/">',
    '</head>', '<body>', '<link rel="canonical" href="/gb/">', '<kumito-slot></kumito-slot>', '</body>', '</html>', '',
  ].join('\n');
  const run = await runTree(t, {
    'layout.html': rootLayout,
    '_parts/p.html': '<link rel="canonical" href="/partc/">\n',
    'index.html': '<title>Home</title>\n<p>x</p>\n',
    'guide/layout.html': '<div><link rel="canonical" href="/innerc/"><kumito-slot></kumito-slot></div>\n',
    'guide/index.html': '<title>Guide</title>\n<p>g</p>\n<link rel="canonical" href="/pc/">\n',
    '(blog)/layout.html': groupLayout,
    '(blog)/post.html': '<title>Post</title>\n<p>b</p>\n',
  }, { basePath: '/docs' });

  const guide = fileText(run, 'guide/index.html');
  const guideHead = headOf(guide);
  for (const want of ['<link rel="canonical" href="/rc/">', '<link rel="canonical" href="/rtc/">', '<link rel="canonical" href="/rnc/">']) {
    assert.ok(guideHead.includes(want), `${want} stays in the outer head: ${guideHead}`);
  }
  assert.ok(guideHead.includes('<link rel="canonical" href="https://example.com/docs/guide/">'), 'the generated canonical');
  for (const want of [
    '<link rel="canonical" href="/docs/lb/">',
    '<link rel="canonical" href="/docs/btc/">',
    '<link rel="canonical" href="/docs/partc/">',
    '<link rel="canonical" href="/docs/innerc/">',
    '<link rel="canonical" href="/docs/pc/">',
  ]) assert.ok(guide.includes(want), `${want} in ${guide}`);
  for (const bad of ['href="/lb/"', 'href="/btc/"', 'href="/partc/"', 'href="/innerc/"', 'href="/pc/"', 'href="/docs/rc/"', 'href="/docs/rtc/"', 'href="/docs/rnc/"']) {
    assert.equal(guide.includes(bad), false, `${bad} must not appear in ${guide}`);
  }

  const post = fileText(run, 'post/index.html');
  assert.ok(headOf(post).includes('<link rel="CANONICAL" href="/gc/">'), headOf(post));
  assert.ok(post.includes('<link rel="canonical" href="/docs/gb/">'), post);
  assert.equal(post.includes('href="/docs/gc/"'), false, post);
});
