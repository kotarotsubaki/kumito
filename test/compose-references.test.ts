/*
 * SPEC-64 / TEST-48 (classification part): the shared reference classifier, the
 * attribute table, the link exclusion, the srcset scanner and the JS string-literal
 * extractor exported from src/compose/ for #7, #9 and #10 (REQ-013, REQ-014).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFragment } from 'parse5';
import type { DefaultTreeAdapterMap } from 'parse5';
import { jsStringReferences } from '../src/compose/js-strings.ts';
import { classifyReference, isReferenceLink, REFERENCE_ATTRIBUTES, srcsetUrls } from '../src/compose/references.ts';
import { positionAt } from './helpers/compose.ts';

type Element = DefaultTreeAdapterMap['element'];

function linkOf(html: string): Element {
  const node = parseFragment(html).childNodes[0] as Element;
  assert.equal(node.nodeName, 'link');
  return node;
}

test('TEST-48 / SPEC-64: classification order data -> external -> mailto/tel -> scheme -> same-page -> internal -> relative', () => {
  const cases: [string, boolean, string][] = [
    ['data:image/png;base64,AAAA', false, 'data'],
    ['DATA:text/plain,x', false, 'data'],
    ['https://example.com/a.png', false, 'external'],
    ['http://example.com/', false, 'external'],
    ['//cdn.example/x.png', false, 'external'],
    ['HTTPS://example.com/a.png', false, 'external'],
    ['mailto:a@example.com', true, 'unchecked'],
    ['tel:+123', true, 'unchecked'],
    ['MAILTO:a@example.com', true, 'unchecked'],
    ['mailto:a@example.com', false, 'scheme'],
    ['tel:+123', false, 'scheme'],
    ['javascript:void(0)', true, 'scheme'],
    ['ftp://example.com/', false, 'scheme'],
    ['#missing', true, 'same-page'],
    ['#', false, 'same-page'],
    ['/a/', true, 'internal'],
    ['/', false, 'internal'],
    ['a/b', true, 'relative'],
    ['./a', false, 'relative'],
    ['../a', false, 'relative'],
    ['', false, 'relative'],
    ['?q=1', false, 'relative'],
  ];
  for (const [raw, inLinkHref, kind] of cases) {
    assert.equal(classifyReference(raw, inLinkHref).kind, kind, `${JSON.stringify(raw)} (inLinkHref ${inLinkHref})`);
  }
});

test('SPEC-64: leading and trailing ASCII whitespace is removed before classification', () => {
  const r = classifyReference(' \t\n/a/?q=1#x \f\r', true);
  assert.equal(r.kind, 'internal');
  assert.equal(r.value, '/a/?q=1#x');
  assert.equal(classifyReference('  //cdn.example/x.png', false).kind, 'external');
  assert.equal(classifyReference('\u00a0/a/', false).kind, 'relative', 'U+00A0 is not ASCII whitespace');
});

test('TEST-48 / SPEC-64: an internal reference splits into path, query and fragment, left as written', () => {
  const r = classifyReference('/a/?q=1#x', true);
  assert.deepEqual([r.kind, r.path, r.query, r.fragment, r.decoded, r.linkFormFault], ['internal', '/a/', '?q=1', '#x', '/a/', false]);
  const hashFirst = classifyReference('/a/#x?y', true);
  assert.deepEqual([hashFirst.path, hashFirst.query, hashFirst.fragment], ['/a/', '', '#x?y']);
  const plain = classifyReference('/a/', true);
  assert.deepEqual([plain.path, plain.query, plain.fragment], ['/a/', '', '']);
  for (const raw of ['/a/?q=1#x', '/b?c', '/d#e?f', '/g/']) {
    const p = classifyReference(raw, false);
    assert.equal((p.path ?? '') + (p.query ?? '') + (p.fragment ?? ''), raw);
  }
});

test('TEST-48 / SPEC-64: the path is percent-decoded as UTF-8; malformed escapes decode to null', () => {
  assert.equal(classifyReference('/img/a%20b.png', false).decoded, '/img/a b.png');
  assert.equal(classifyReference('/%E3%81%82/', false).decoded, '/あ/');
  assert.equal(classifyReference('/%E0%A4%A', false).decoded, null);
  assert.equal(classifyReference('/a%2', false).decoded, null);
  assert.equal(classifyReference('/a/?q=%ZZ', false).decoded, '/a/', 'only the path is decoded');
});

test('TEST-48 / SPEC-64: a ., .. or empty segment in the path is a link-form fault; / and /a/ are not', () => {
  for (const raw of ['/a/../b/', '/a//b', '/./', '/a/./b', '/..', '/a/%2E%2E/b/', '/a//']) {
    assert.equal(classifyReference(raw, true).linkFormFault, true, raw);
  }
  for (const raw of ['/', '/a/', '/a/b', '/a.b/', '/..a/', '/a/?x=/../', '/a/#/../']) {
    assert.equal(classifyReference(raw, true).linkFormFault, false, raw);
  }
});

test('SPEC-64: only internal references carry path fields', () => {
  for (const raw of ['data:x', 'https://a.example/', '#x', 'a/b', 'mailto:x']) {
    const r = classifyReference(raw, true);
    assert.equal(r.path, undefined, raw);
    assert.equal(r.decoded, undefined, raw);
    assert.equal(r.linkFormFault, undefined, raw);
  }
});

test('SPEC-64: classifyReference never throws', () => {
  for (const raw of ['%', '/%', '/\u0000', '\ud800', '/\ud800', ':', 'a:', '1a:b', '/'.repeat(1000)]) {
    assert.doesNotThrow(() => classifyReference(raw, false), raw);
  }
  assert.equal(classifyReference('1a:b', false).kind, 'relative', 'a scheme starts with a letter');
});

test('SPEC-64: the attribute table has exactly the SPEC-64 rows with their rule IDs and asset flags', () => {
  const rows = REFERENCE_ATTRIBUTES.map((r) => `${r.element} ${r.attribute} ${r.mode} ${r.existence} ${r.external} ${r.assetReference}`).sort();
  const want = [
    'a href rewrite html/link-internal html/link-external true',
    'area href rewrite html/link-internal html/link-external true',
    'img src rewrite html/resource-exists site/external-resource true',
    'img srcset srcset html/resource-exists site/external-resource true',
    'source src rewrite html/resource-exists site/external-resource true',
    'source srcset srcset html/resource-exists site/external-resource true',
    'video src rewrite html/resource-exists site/external-resource true',
    'video poster rewrite html/resource-exists site/external-resource true',
    'audio src rewrite html/resource-exists site/external-resource true',
    'track src rewrite html/resource-exists site/external-resource true',
    'link href rewrite html/resource-exists null true',
    'form action rewrite html/link-internal html/form-action false',
    'button formaction rewrite html/link-internal html/form-action false',
    'input formaction rewrite html/link-internal html/form-action false',
    'meta content og-image html/resource-exists null true',
  ].sort();
  assert.deepEqual(rows, want);
});

test('SPEC-64: isReferenceLink excludes the targets of html/no-manual-asset-link and html/no-manual-generated-head', () => {
  const excluded = [
    '<link rel="stylesheet" href="/a.css">',
    '<link rel="STYLESHEET" href="/a.css">',
    '<link rel="alternate stylesheet" href="/a.css">',
    '<link rel="modulepreload" href="/a.js">',
    '<link rel="canonical" href="/">',
    '<link rel="preload" as="style" href="/x">',
    '<link rel="preload" as=" Script " href="/x">',
    '<link rel="preload" href="/a.CSS">',
    '<link rel="preload" href="/a.js?v=1">',
    '<link rel="preload" href="/a.mjs#x">',
  ];
  for (const html of excluded) assert.equal(isReferenceLink(linkOf(html)), false, html);
  const included = [
    '<link rel="icon" href="/favicon.ico">',
    '<link rel="apple-touch-icon" href="/a.png">',
    '<link rel="preload" as="image" href="/a.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    '<link href="/x">',
  ];
  for (const html of included) assert.equal(isReferenceLink(linkOf(html)), true, html);
});

test('SPEC-64: srcsetUrls returns every candidate URL span', () => {
  const spans = (v: string) => srcsetUrls(v).map((s) => v.slice(s.start, s.end));
  assert.deepEqual(spans('/a.png 1x, /b.png 2x'), ['/a.png', '/b.png']);
  assert.deepEqual(spans('/img/a.png, /img/b.png 2x'), ['/img/a.png', '/img/b.png']);
  assert.deepEqual(spans('  /a.png  ,  /b.png 100w  '), ['/a.png', '/b.png']);
  assert.deepEqual(spans('/a.png'), ['/a.png']);
  assert.deepEqual(spans(''), []);
  assert.deepEqual(spans(' , ,'), []);
  assert.deepEqual(spans('data:image/png;base64,AA 1x, /b.png 2x'), ['data:image/png;base64,AA', '/b.png']);
  assert.deepEqual(spans('/a,b.png 1x,/c.png'), ['/a,b.png', '/c.png']);
  for (const v of ['/a.png 1x, /b.png 2x', '/x,,, /y']) {
    const list = srcsetUrls(v);
    for (let i = 1; i < list.length; i += 1) assert.ok(list[i]!.start >= list[i - 1]!.end, 'spans never overlap');
  }
});

// ---------------------------------------------------------------- JS string literals

function values(text: string): string[] {
  return jsStringReferences(text, 'src/a.js').map((r) => r.value);
}

test('SPEC-64: JS string literals and expressionless template literals starting with / are extracted', () => {
  const js = 'const a = "/guide/";\nconst b = \'/x.png\';\nconst c = `/t/`;\nconst d = `/e/${1}`;\nconst e = "rel/";\nconst f = "//cdn/";\nconst g = "https://x/";\n';
  assert.deepEqual(values(js), ['/guide/', '/x.png', '/t/']);
  for (const r of jsStringReferences(js, 'src/a.js')) assert.equal(r.reference.kind, 'internal');
});

test('SPEC-64: property keys, class members, directives and import/export sources are not extracted', () => {
  const js = '"/directive/";\nconst o = { "/key/": "/value/", ["/computed/"]: 1 };\nclass K { "/m/"() {} "/p/" = 1; }\n';
  assert.deepEqual(values(js), ['/value/', '/computed/']);
});

test('SPEC-64: module syntax does not parse as a script and yields []', () => {
  assert.deepEqual(values('import x from "/a.js";\nconst y = "/b/";\n'), []);
  assert.deepEqual(values('export const y = "/b/";\n'), []);
});

test('SPEC-64: a syntax error yields [] and never throws', () => {
  assert.deepEqual(values('const = "/a/";'), []);
  assert.deepEqual(values(''), []);
});

test('TEST-48 / SPEC-64: the literal operand of "/x" + y is extracted as a literal', () => {
  const js = 'const y = "z";\nconst joined = "/x" + y;\n';
  assert.deepEqual(values(js), ['/x']);
});

test('SPEC-64: spans are UTF-16 offsets with quotes; locations count code points', () => {
  const js = 'const e = "😀"; const a = "/a/?q=1#x";\n`/t/`;\n';
  const refs = jsStringReferences(js, 'src/x.js');
  assert.equal(refs.length, 2);
  const [a, t] = refs as [typeof refs[0], typeof refs[0]];
  assert.equal(js.slice(a.start, a.end), '"/a/?q=1#x"');
  assert.deepEqual(a.location, { file: 'src/x.js', start: positionAt(js, a.start), end: positionAt(js, a.end) });
  assert.deepEqual(a.location.start, { line: 1, column: 26 });
  assert.equal(a.reference.path, '/a/');
  assert.equal(a.reference.query, '?q=1');
  assert.equal(a.reference.fragment, '#x');
  assert.equal(js.slice(t.start, t.end), '`/t/`');
  assert.deepEqual(t.location.start, { line: 2, column: 1 });
});

test('SPEC-64: the value of an escaped literal is its cooked value', () => {
  const refs = jsStringReferences('const a = "\\u002Fa\\u002F";\n', 'src/a.js');
  assert.deepEqual(refs.map((r) => r.value), ['/a/']);
});

// ---------------------------------------------------------------- code review iteration 2 (C1-2, C1-3)

test('SPEC-64: the .css/.js/.mjs suffix exclusion applies only with rel preload; other rels with those hrefs are references', () => {
  const included = [
    '<link rel="prefetch" href="/lib/x.mjs">',
    '<link rel="alternate" href="/feed.css">',
    '<link rel="icon" href="/a.js">',
    '<link rel="next" href="/n.CSS?q=1">',
    '<link href="/plain.js#x">',
    '<link rel="preload" as="fetch" href="/a.json">',
    '<link rel="preload" as="font" href="/f.woff2">',
    '<link rel="preload">',
    '<link rel="preload" href="/a.css.map">',
  ];
  for (const html of included) assert.equal(isReferenceLink(linkOf(html)), true, html);
  const excluded = [
    '<link rel="PRELOAD" href="/A.JS">',
    '<link rel="preload" href=" /a.css ">',
    '<link rel="prefetch preload" href="/x.mjs?y">',
    '<link rel="preload" as="fetch" href="/z.mjs">',
    '<link rel="preload" as="image" href="/a.css">',
  ];
  for (const html of excluded) assert.equal(isReferenceLink(linkOf(html)), false, html);
});

test('SPEC-64: a canonical link is excluded only inside an outer layout head; elsewhere it is a reference', () => {
  for (const html of ['<link rel="canonical" href="/">', '<link rel="Alternate CANONICAL" href="/x/">']) {
    assert.equal(isReferenceLink(linkOf(html), true), false, html);
    assert.equal(isReferenceLink(linkOf(html), false), true, html);
  }
  for (const html of ['<link rel="stylesheet" href="/a.css">', '<link rel="modulepreload" href="/a.js">', '<link rel="preload" href="/a.js">']) {
    assert.equal(isReferenceLink(linkOf(html), false), false, `${html} is excluded in any location`);
  }
  assert.equal(isReferenceLink(linkOf('<link rel="icon" href="/favicon.ico">'), false), true);
});
