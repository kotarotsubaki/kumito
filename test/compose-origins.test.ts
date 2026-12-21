/*
 * TEST-22 (SPEC-28): provenance. Every element, attribute and text node of a composed
 * page has an Origin in its source file; `locationsOf` gives the node position first,
 * then the include call positions innermost to outermost. Fixture `compose-origins`
 * plus scratch-tree edges and the origins.ts O-5 oracles.
 */

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import type { DefaultTreeAdapterMap } from 'parse5';
import type { Composition } from '../src/compose/index.ts';
import { locationsOf, type OriginSpan } from '../src/compose/origins.ts';
import { summarize } from './helpers/assert.ts';
import { at, atFile, composeAt, composeTree, type Tree } from './helpers/compose.ts';
import { FIXTURES, type Context } from './helpers/layout.ts';

const ROOT = join(FIXTURES, 'compose-origins');

function compositionOf(list: Composition[], page: string): Composition {
  const found = list.find((c) => c.page.page === page);
  if (!found) assert.fail(`no composition for ${page}: ${summarize(list.map((c) => c.page.page))}`);
  return found;
}

function slice(c: Composition, s: OriginSpan): string {
  return c.page.html.slice(s.start, s.end);
}

/** The single span of `kind` whose slice equals `text` (or the nth). */
function spanFor(c: Composition, kind: OriginSpan['kind'], text: string, nth = 0): OriginSpan {
  const found = c.spans.filter((s) => s.kind === kind && slice(c, s) === text);
  if (found.length <= nth) assert.fail(`no ${kind} span ${nth} slicing ${summarize(text)}; spans: ${summarize(c.spans.map((s) => [s.kind, slice(c, s)]))}`);
  return found[nth]!;
}

type TreeNode = DefaultTreeAdapterMap['node'];
type TreeElement = DefaultTreeAdapterMap['element'];
type TreeAttr = TreeElement['attrs'][number];
type ExpectedSpan = { kind: OriginSpan['kind']; start: number; end: number };

const HTML_NS = 'http://www.w3.org/1999/xhtml';
// parse5 serializer rules with scriptingEnabled: false (raw-text parents, void elements, escapes).
const RAW_TEXT = new Set(['style', 'script', 'xmp', 'iframe', 'noembed', 'noframes', 'plaintext']);
const VOID = new Set(['area', 'base', 'basefont', 'bgsound', 'br', 'col', 'embed', 'frame', 'hr', 'img', 'input', 'keygen', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const escapeText = (s: string) => s.replace(/&/g, '&amp;').replace(/\u00a0/g, '&nbsp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/\u00a0/g, '&nbsp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function attrText(a: TreeAttr): string {
  let name = a.name;
  if (a.namespace === 'http://www.w3.org/XML/1998/namespace') name = `xml:${a.name}`;
  else if (a.namespace === 'http://www.w3.org/2000/xmlns/') name = a.name === 'xmlns' ? 'xmlns' : `xmlns:${a.name}`;
  else if (a.namespace === 'http://www.w3.org/1999/xlink') name = `xlink:${a.name}`;
  else if (a.namespace) name = `${a.prefix}:${a.name}`;
  return `${name}="${escapeAttr(a.value)}"`;
}

/**
 * Independently of the production code, walks Composition.document in serialization order
 * (template content included) and returns the html it serializes to plus one expected span
 * per element, attribute and text node (O-1, O-4).
 */
function treeSpans(document: Composition['document']): { html: string; spans: ExpectedSpan[] } {
  let html = '';
  const spans: ExpectedSpan[] = [];
  const visit = (node: TreeNode): void => {
    if (node.nodeName === '#documentType') {
      html += `<!DOCTYPE ${(node as DefaultTreeAdapterMap['documentType']).name}>`;
      return;
    }
    if (node.nodeName === '#comment') {
      html += `<!--${(node as DefaultTreeAdapterMap['commentNode']).data}-->`;
      return;
    }
    if (node.nodeName === '#text') {
      const parent = (node as DefaultTreeAdapterMap['textNode']).parentNode;
      const raw = parent !== null && 'tagName' in parent && parent.namespaceURI === HTML_NS && RAW_TEXT.has(parent.tagName);
      const value = (node as DefaultTreeAdapterMap['textNode']).value;
      const text = raw ? value : escapeText(value);
      spans.push({ kind: 'text', start: html.length, end: html.length + text.length });
      html += text;
      return;
    }
    const el = node as TreeElement;
    const start = html.length;
    html += `<${el.tagName}`;
    const attrs: ExpectedSpan[] = [];
    for (const a of el.attrs) {
      html += ' ';
      const text = attrText(a);
      attrs.push({ kind: 'attribute', start: html.length, end: html.length + text.length });
      html += text;
    }
    html += '>';
    spans.push({ kind: 'element', start, end: html.length }, ...attrs);
    const isHtml = el.namespaceURI === HTML_NS;
    if (isHtml && VOID.has(el.tagName)) return;
    const children = isHtml && el.tagName === 'template' ? (el as DefaultTreeAdapterMap['template']).content.childNodes : el.childNodes;
    for (const child of children) visit(child);
    html += `</${el.tagName}>`;
  };
  for (const child of document.childNodes) visit(child);
  return { html, spans };
}

/** The invariants of O-1 to O-4 on one composition. */
function assertSpanInvariants(c: Composition): void {
  const { html, origins } = c.page;
  // O-1/O-4 against the tree itself: every element, attribute and text node, one for one.
  const tree = treeSpans(c.document);
  assert.equal(tree.html, html, `${c.page.page}: Composition.document serializes to ComposedPage.html`);
  assert.deepEqual(
    c.spans.map(({ kind, start, end }) => ({ kind, start, end })),
    tree.spans,
    `${c.page.page}: one span per element, attribute and text node of the composed tree, in serialization order`,
  );
  assert.equal(c.spans.length, origins.length, `${c.page.page}: one span per origin`);
  let elements = 0;
  for (let i = 0; i < c.spans.length; i += 1) {
    const s = c.spans[i]!;
    assert.equal(s.origin, origins[i], `${c.page.page}: spans[${i}].origin is origins[${i}]`);
    assert.ok(s.start >= 0 && s.start <= s.end && s.end <= html.length, `${c.page.page}: span ${i} inside html`);
    const text = html.slice(s.start, s.end);
    if (s.kind === 'element') {
      elements += 1;
      assert.match(text, /^<[^\s/>]+(?:\s[^>]*)?>$/s, `${c.page.page}: element span ${i} is a start tag: ${summarize(text)}`);
    }
    if (s.kind === 'attribute') assert.match(text, /^[^\s="]+="[^"]*"$/s, `${c.page.page}: attribute span ${i}: ${summarize(text)}`);
    if (i > 0) assert.ok(s.start >= c.spans[i - 1]!.start, `${c.page.page}: spans in serialization order`);
    assert.ok(s.origin.file.startsWith('src/'), `${c.page.page}: origin file ${s.origin.file}`);
    assert.ok(s.origin.start.line >= 1 && s.origin.start.column >= 1);
    for (const entry of s.origin.includeChain) {
      const decoded = JSON.parse(entry) as unknown;
      assert.ok(Array.isArray(decoded) && decoded.length === 5 && typeof decoded[0] === 'string' && decoded.slice(1).every((n) => Number.isInteger(n) && (n as number) >= 1), `includeChain entry ${entry}`);
    }
  }
  // Every start tag of html has an element span (generated head elements are never in html).
  // Text spans (raw text included) and comments are blanked first so `<` inside them is not a tag.
  let markup = html;
  for (const s of c.spans) if (s.kind === 'text') markup = markup.slice(0, s.start) + ' '.repeat(s.end - s.start) + markup.slice(s.end);
  markup = markup.replace(/<!--[\s\S]*?-->/g, (m) => ' '.repeat(m.length));
  const tags = (markup.match(/<[a-zA-Z][^\s/>]*/g) ?? []).length;
  assert.equal(elements, tags, `${c.page.page}: every element has an Origin`);
}

async function fixture() {
  return composeAt(ROOT);
}

test('TEST-22: the same id in the outer layout and the page maps to a position in each file', async () => {
  const { result } = await fixture();
  const c = compositionOf(result.compositions, 'index.html');
  const header = spanFor(c, 'element', '<header id="top">');
  assert.deepEqual(locationsOf(header.origin), [atFile(ROOT, 'layout.html', '<header id="top">')]);
  const main = spanFor(c, 'element', '<main id="top">');
  assert.deepEqual(locationsOf(main.origin), [atFile(ROOT, 'index.html', '<main id="top">')]);
  const idInLayout = spanFor(c, 'attribute', 'id="top"', 0);
  assert.deepEqual(locationsOf(idInLayout.origin), [atFile(ROOT, 'layout.html', 'id="top"')]);
  const idInPage = spanFor(c, 'attribute', 'id="top"', 1);
  assert.deepEqual(locationsOf(idInPage.origin), [atFile(ROOT, 'index.html', 'id="top"')]);
});

test('TEST-22: a second main inside a part maps to the part position, then each include call, innermost first', async () => {
  const { result } = await fixture();
  const c = compositionOf(result.compositions, 'index.html');
  const second = spanFor(c, 'element', '<main>');
  assert.deepEqual(locationsOf(second.origin), [
    atFile(ROOT, '_parts/extra.html', '<main>'),
    atFile(ROOT, '_parts/wrap.html', '<kumito-include src="extra">'),
    atFile(ROOT, 'index.html', '<kumito-include src="wrap">'),
  ]);
  assert.equal(second.origin.includeChain.length, 2);
  const text = spanFor(c, 'text', 'Extra');
  assert.equal(text.origin.file, 'src/_parts/extra.html');
  assert.deepEqual(locationsOf(text.origin).slice(1), locationsOf(second.origin).slice(1));
});

test('TEST-22: the Origin of an element names its file and start tag; includeChain is [] for layout and page nodes', async () => {
  const { result } = await fixture();
  const c = compositionOf(result.compositions, 'index.html');
  const section = spanFor(c, 'element', '<section class="wrap">');
  const { includeChain, ...rest } = section.origin;
  assert.deepEqual(rest, atFile(ROOT, '_parts/wrap.html', '<section class="wrap">'));
  assert.deepEqual(includeChain.map((e) => JSON.parse(e)), [['src/index.html', 3, 1, 3, 28]]);
  assert.deepEqual(spanFor(c, 'element', '<header id="top">').origin.includeChain, []);
  assert.deepEqual(spanFor(c, 'element', '<main id="top">').origin.includeChain, []);
});

test('TEST-22: every composed page satisfies the span invariants', async () => {
  for (const name of ['compose-origins', 'compose-syntax', 'compose-fragment', 'compose-merge', 'emit-links', 'emit-basepath', 'emit-head', 'emit-base']) {
    const { result } = await composeAt(join(FIXTURES, name));
    assert.equal(result.compositions.length, result.pages.length, name);
    for (let i = 0; i < result.pages.length; i += 1) {
      assert.equal(result.compositions[i]!.page, result.pages[i], `${name}: pages[i] is compositions[i].page`);
      assertSpanInvariants(result.compositions[i]!);
    }
  }
});

test('SPEC-28: locationsOf does not mutate the Origin and returns the node first', async () => {
  const { result } = await fixture();
  const c = compositionOf(result.compositions, 'index.html');
  const origin = spanFor(c, 'element', '<main>').origin;
  const before = JSON.stringify(origin);
  const locations = locationsOf(origin);
  assert.equal(JSON.stringify(origin), before);
  assert.deepEqual(locations[0], { file: origin.file, start: origin.start, end: origin.end });
});

// ---------------------------------------------------------------- edges and oracles

async function composeOne(t: Context, files: Tree): Promise<Composition> {
  const { result } = await composeTree(t, files);
  const c = compositionOf(result.compositions, 'index.html');
  assertSpanInvariants(c);
  return c;
}

const layoutBody = (body: string) => `<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;

test('SPEC-28 edge: text merged across the slot seam keeps the Origin of its non-whitespace part', async (t) => {
  const page = '<title>T</title>\nHello\n';
  const c = await composeOne(t, { 'index.html': page });
  const text = c.spans.find((s) => s.kind === 'text' && slice(c, s).includes('Hello'));
  assert.ok(text, summarize(c.spans));
  assert.equal(text.origin.file, 'src/index.html');
  assert.deepEqual(text.origin.includeChain, []);
});

test('SPEC-28 edge: attributes get their own spans and Origins, in attribute order', async (t) => {
  const page = '<title>T</title>\n<a href="/x/" class="k">x</a>\n';
  const c = await composeOne(t, { 'index.html': page });
  const href = spanFor(c, 'attribute', 'href="/x/"');
  const cls = spanFor(c, 'attribute', 'class="k"');
  assert.ok(href.start < cls.start);
  assert.deepEqual(locationsOf(href.origin), [at('index.html', page, 'href="/x/"')]);
  assert.deepEqual(locationsOf(cls.origin), [at('index.html', page, 'class="k"')]);
});

test('SPEC-28 edge: the merged title text takes the Origin of the page title text', async (t) => {
  const page = '<title>Install</title>\n<p>x</p>\n';
  const c = await composeOne(t, { 'index.html': page });
  const title = spanFor(c, 'text', 'Install');
  assert.equal(title.origin.file, 'src/index.html');
  assert.deepEqual(title.origin.start, { line: 1, column: 8 });
});

test('SPEC-28 edge: a merged meta content takes the Origin of the page attribute', async (t) => {
  const page = '<title>T</title>\n<meta name="description" content="Page">\n<p>x</p>\n';
  const c = await composeOne(t, {
    'layout.html': '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n<meta name="description" content="Layout">\n</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n',
    'index.html': page,
  });
  const content = spanFor(c, 'attribute', 'content="Page"');
  assert.deepEqual(locationsOf(content.origin), [at('index.html', page, 'content="Page"')]);
});

test('SPEC-28 edge: a page without a title and a template without text produce no misaligned span', async (t) => {
  const page = '<p id="only">x</p>\n';
  const c = await composeOne(t, { 'index.html': page });
  assert.deepEqual(locationsOf(spanFor(c, 'element', '<p id="only">').origin), [at('index.html', page, '<p id="only">')]);
});

test('SPEC-28 oracle (a): plaintext in the slot followed by a layout footer keeps every span', async (t) => {
  const layout = layoutBody('<kumito-slot></kumito-slot><footer>after</footer>');
  const c = await composeOne(t, { 'layout.html': layout, 'index.html': '<title>T</title><plaintext>hello' });
  assert.ok(c.spans.some((s) => s.kind === 'text' && slice(c, s) === 'hello'));
  const footer = spanFor(c, 'element', '<footer>');
  assert.deepEqual(locationsOf(footer.origin), [at('layout.html', layout, '<footer>')]);
  assert.equal(spanFor(c, 'text', 'after').origin.file, 'src/layout.html');
});

test('SPEC-28 oracle (b): a closed plaintext swallows the rest as one text span', async (t) => {
  const c = await composeOne(t, { 'index.html': '<title>T</title><plaintext>a</plaintext><p>b' });
  assert.ok(c.spans.some((s) => s.kind === 'text' && slice(c, s).startsWith('a</plaintext><p>b')), summarize(c.spans.map((s) => slice(c, s))));
});

test('SPEC-28 oracle (c): a raw-text part inside svg keeps the part Origin and the include chain', async (t) => {
  const page = '<title>T</title>\n<svg><kumito-include src="s"></kumito-include></svg><footer>after</footer>\n';
  const c = await composeOne(t, { 'index.html': page, '_parts/s.html': '<style>a<b></b></style>' });
  const style = spanFor(c, 'element', '<style>');
  assert.equal(style.origin.file, 'src/_parts/s.html');
  const call = at('index.html', page, '<kumito-include src="s">');
  assert.deepEqual(locationsOf(style.origin), [at('_parts/s.html', '<style>a<b></b></style>', '<style>'), call]);
  const text = spanFor(c, 'text', 'a<b></b>');
  assert.deepEqual(locationsOf(text.origin), [at('_parts/s.html', '<style>a<b></b></style>', 'a<b></b>'), call]);
  const footer = spanFor(c, 'element', '<footer>');
  assert.deepEqual(locationsOf(footer.origin), [at('index.html', page, '<footer>')]);
  const after = spanFor(c, 'text', 'after');
  assert.deepEqual(locationsOf(after.origin), [at('index.html', page, 'after')]);
});

for (const host of ['svg', 'math'] as const) {
  test(`SPEC-28 oracle (d): a kumito-slot inside ${host} keeps the page nodes' spans and Origins in place`, async (t) => {
    const layout = layoutBody(`<${host}><kumito-slot></kumito-slot></${host}><footer>after</footer>`);
    const page = '<title>T</title><b id="m">x</b>';
    const c = await composeOne(t, { 'layout.html': layout, 'index.html': page });
    const b = spanFor(c, 'element', '<b id="m">');
    assert.deepEqual(locationsOf(b.origin), [at('index.html', page, '<b id="m">')]);
    assert.deepEqual(locationsOf(spanFor(c, 'attribute', 'id="m"').origin), [at('index.html', page, 'id="m"')]);
    assert.deepEqual(locationsOf(spanFor(c, 'text', 'x').origin), [at('index.html', page, 'x')]);
    const hostSpan = spanFor(c, 'element', `<${host}>`);
    assert.deepEqual(locationsOf(hostSpan.origin), [at('layout.html', layout, `<${host}>`)]);
    assert.ok(hostSpan.start < b.start, `${host} start tag precedes the page node`);
    assert.deepEqual(locationsOf(spanFor(c, 'element', '<footer>').origin), [at('layout.html', layout, '<footer>')]);
    assert.deepEqual(locationsOf(spanFor(c, 'text', 'after').origin), [at('layout.html', layout, 'after')]);
  });
}

test('SPEC-28 edge: template content and noscript children each have spans and Origins', async (t) => {
  const page = '<title>T</title>\n<template><a href="/t/" class="k">t</a></template><noscript><p title="n">n</p></noscript>\n';
  const c = await composeOne(t, { 'index.html': page });
  assert.deepEqual(locationsOf(spanFor(c, 'element', '<a href="/t/" class="k">').origin), [at('index.html', page, '<a href="/t/" class="k">')]);
  assert.deepEqual(locationsOf(spanFor(c, 'attribute', 'class="k"').origin), [at('index.html', page, 'class="k"')]);
  assert.deepEqual(locationsOf(spanFor(c, 'attribute', 'title="n"').origin), [at('index.html', page, 'title="n"')]);
  assert.deepEqual(locationsOf(spanFor(c, 'text', 'n').origin), [at('index.html', page, 'n</p>')].map((l) => ({ ...l, end: { line: l.start.line, column: l.start.column + 1 } })));
});

test('SPEC-28 oracle (e): an include written inside a layout script is raw text and is not expanded', async (t) => {
  const layout = layoutBody('<script>/*<kumito-include src="x"></kumito-include>*/</script>\n<kumito-slot></kumito-slot>');
  const { result } = await composeTree(t, { 'layout.html': layout, 'index.html': '<title>T</title>\n<p>x</p>\n' });
  assert.equal(result.diagnostics.filter((d) => d.ruleId === 'core/include-missing').length, 0);
  const c = compositionOf(result.compositions, 'index.html');
  assertSpanInvariants(c);
  assert.ok(c.spans.some((s) => s.kind === 'text' && slice(c, s) === '/*<kumito-include src="x"></kumito-include>*/'));
});
