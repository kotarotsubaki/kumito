/*
 * Issue #41: within one composeSite call, the line-start index of each source file is built
 * at most once, reused for every location lookup in that file and discarded when the call
 * ends (REQ-001, REQ-002); output bytes, origins and diagnostic positions stay exactly as at
 * 2f4fb28 (REQ-004, REQ-005).
 *
 * Oracles are counts, literals or the independent `at`/`spanOf` helpers, never wall-clock
 * time (REQ-005 d). Two independent observations of index construction are used:
 * - a SourceFile whose `text` is a counting getter: every index build reads `file.text`
 *   once, so the number of reads must not depend on the number of located nodes, nor on
 *   whether the source stage also locates something in that file (one shared locator);
 * - `createLocator(config, counting)`, whose `positions` argument records each text it
 *   indexes (parse.ts L-2).
 *
 * T1 regression (counting getter, public API), T2 exact counts with shared files,
 * T3 output bytes, T4 origins, T5 diagnostic positions, T6 invariants. Plan-review
 * corrections S1-1 to S1-4 are applied (see each test).
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { composePages } from '../src/compose/compose.ts';
import { composeSite, type ComposeResult, type Composition } from '../src/compose/index.ts';
import { locationsOf, type OriginSpan } from '../src/compose/origins.ts';
import { createLocator } from '../src/compose/parse.ts';
import { sourceDiagnostics } from '../src/compose/rules.ts';
import { loadConfig } from '../src/config/load.ts';
import { positionsOf } from '../src/config/position.ts';
import { resolveSite } from '../src/site/index.ts';
import type { EffectiveConfig, Location, Origin, Position, SiteModel, SourceFile } from '../src/types.ts';
import { summarize } from './helpers/assert.ts';
import { SITE_URL, at, composeAt, composeTree, fileText, positionAt, runTree, treeProject, type Tree } from './helpers/compose.ts';
import { FIXTURES, scratchProject, type Context } from './helpers/layout.ts';

const ROOT = join(FIXTURES, 'compose-origins');
const ORIGINS_LAYOUT = readFileSync(join(ROOT, 'src', 'layout.html'), 'utf8');

/** The repeated-element page of the request: `<title>Home</title>` then N `<p id="x">Hello</p>` lines. */
function repeated(n: number): string {
  return '<title>Home</title>\n' + '<p id="x">Hello</p>\n'.repeat(n);
}

type Loaded = { config: EffectiveConfig; configName: string; site: SiteModel };

async function loadAt(root: string): Promise<Loaded> {
  const loaded = loadConfig(undefined, root);
  if (loaded.kind !== 'ok') assert.fail(`config of ${root} must load: ${summarize(loaded)}`);
  const resolved = await resolveSite(loaded.config, loaded.configFile.name);
  return { config: loaded.config, configName: loaded.configFile.name, site: resolved.site };
}

async function loadTree(t: Context, files: Tree, config: Record<string, unknown> = {}): Promise<Loaded> {
  return loadAt(treeProject(t, files, config));
}

/** A copy of `site` whose file `path` is replaced by `make(original)`; layoutsFor delegates. */
function withFile(site: SiteModel, path: string, make: (original: SourceFile) => SourceFile): SiteModel {
  if (!site.files.some((f) => f.path === path)) assert.fail(`no ${path} in ${summarize(site.files.map((f) => f.path))}`);
  return { files: site.files.map((f) => (f.path === path ? make(f) : f)), layoutsFor: (page) => site.layoutsFor(page) };
}

/** A SourceFile equal to `original` except that `text` is `text`, read through a counting getter. */
function counted(original: SourceFile, text: string | null): { file: SourceFile; reads: () => number } {
  let reads = 0;
  const { text: _dropped, ...rest } = original;
  const file = { ...rest, get text(): string | null { reads += 1; return text; } } as SourceFile;
  return { file, reads: () => reads };
}

/** composeSite on `site` with `path` replaced by a counting copy holding `text`; returns the reads in that call. */
function countReads(loaded: Loaded, path: string, text: string): { result: ComposeResult; reads: number } {
  let counter: () => number = () => 0;
  const site = withFile(loaded.site, path, (original) => {
    const c = counted(original, text);
    counter = c.reads;
    return c.file;
  });
  const result = composeSite(loaded.config, loaded.configName, site);
  return { result, reads: counter() };
}

/** A `positions` stand-in that records every text it indexes and delegates to positionsOf. */
function recorder(): { positions: (text: string) => (offset: number) => Position; seen: string[] } {
  const seen: string[] = [];
  return { seen, positions: (text: string) => { seen.push(text); return positionsOf(text); } };
}

function textOf(site: SiteModel, path: string): string {
  const file = site.files.find((f) => f.path === path);
  if (file === undefined || file.text === null) assert.fail(`no text for ${path}`);
  return file.text;
}

function sortedCopy(values: string[]): string[] {
  return [...values].sort();
}

function assertOnePageNoDiagnostics(result: ComposeResult, context: string): void {
  assert.equal(result.pages.length, 1, `${context}: one page; diagnostics ${summarize(result.diagnostics)}`);
  assert.deepEqual(result.diagnostics, [], `${context}: no diagnostics`);
}

function compositionOf(list: Composition[], page: string): Composition {
  const found = list.find((c) => c.page.page === page);
  if (found === undefined) assert.fail(`no composition for ${page}: ${summarize(list.map((c) => c.page.page))}`);
  return found;
}

/** The nth span of `kind` whose slice of the html equals `text`. */
function spanFor(c: Composition, kind: OriginSpan['kind'], text: string, nth = 0): OriginSpan {
  const found = c.spans.filter((s) => s.kind === kind && c.page.html.slice(s.start, s.end) === text);
  if (found.length <= nth) assert.fail(`no ${kind} span ${nth} slicing ${summarize(text)}; spans: ${summarize(c.spans.map((s) => [s.kind, c.page.html.slice(s.start, s.end)]))}`);
  return found[nth] as OriginSpan;
}

/** `{ ...location, includeChain: [] }` */
function own(location: Location): Origin {
  return { ...location, includeChain: [] };
}

/** The includeChain entry of a call location (origins.ts encoding). */
function chainEntry(location: Location): string {
  return JSON.stringify([location.file, location.start.line, location.start.column, location.end.line, location.end.column]);
}

// ------------------------------------------------------------------ T1 regression (REQ-001, REQ-005 d)

test('T1 (#41): text reads of the repeated page do not grow with the number of located nodes in one composeSite call', async () => {
  const loaded = await loadAt(ROOT);
  const counts: number[] = [];
  for (const n of [10, 40, 160]) {
    const { result, reads } = countReads(loaded, 'index.html', repeated(n));
    assertOnePageNoDiagnostics(result, `N = ${n}`);
    assert.ok(reads >= 1, `N = ${n}: the page is read at least once`);
    counts.push(reads);
  }
  // Each <p> adds an element, an attribute and two text locations; rebuilding the index per
  // location reads `text` once per lookup, so counts would grow by about 4 per element.
  assert.deepEqual(counts, [counts[0], counts[0], counts[0]], `reads per composeSite call for N = 10, 40, 160: ${summarize(counts)}`);
});

test('T1 (#41): reads of a layout shared by several pages do not grow with the number of nodes located in it', async (t) => {
  const bigLayout = ORIGINS_LAYOUT.replace('<kumito-slot></kumito-slot>', '<b class="k">L</b>\n'.repeat(60) + '<kumito-slot></kumito-slot>');
  const tree = (n: number, layout: string): Tree => {
    const files: Tree = { 'layout.html': layout };
    for (let i = 0; i < n; i += 1) files[i === 0 ? 'index.html' : `p${i}.html`] = `<title>P${i}</title>\n<p>${i}</p>\n`;
    return files;
  };
  for (const n of [1, 4]) {
    const counts: number[] = [];
    for (const layout of [ORIGINS_LAYOUT, bigLayout]) {
      const loaded = await loadTree(t, tree(n, layout));
      const { result, reads } = countReads(loaded, 'layout.html', layout);
      assert.equal(result.pages.length, n, `${n} pages: ${summarize(result.diagnostics)}`);
      assert.deepEqual(result.diagnostics, []);
      counts.push(reads);
    }
    // 60 extra elements, attributes and texts per composition would add hundreds of reads if each lookup rebuilt the index.
    assert.equal(counts[1], counts[0], `${n} page(s): layout reads with 14 vs 194 located nodes: ${summarize(counts)}`);
  }
});

test('T1/S1-3 (#41): the source stage and composition share one locator (a page-document record adds no text read)', async () => {
  const loaded = await loadAt(ROOT);
  const plain = countReads(loaded, 'index.html', repeated(20));
  assertOnePageNoDiagnostics(plain.result, 'without doctype');
  const withRecord = countReads(loaded, 'index.html', '<!doctype html>' + repeated(20));
  assert.equal(withRecord.result.pages.length, 1);
  assert.deepEqual(withRecord.result.diagnostics.map((d) => d.ruleId), ['core/page-document']);
  assert.deepEqual(withRecord.result.diagnostics[0]?.locations, [{ file: 'src/index.html', start: { line: 1, column: 1 }, end: { line: 1, column: 16 } }]);
  const twoRecords = countReads(loaded, 'index.html', '<!doctype html><html>' + repeated(80));
  assert.deepEqual(twoRecords.result.diagnostics.map((d) => d.ruleId), ['core/page-document', 'core/page-document']);
  assert.equal(withRecord.reads, plain.reads, 'locating a source-stage record in the page does not index it a second time');
  assert.equal(twoRecords.reads, plain.reads, 'more records and more nodes still give the same number of reads');
});

// ------------------------------------------------------------------ T2 exact counts (REQ-001, AC-1)

const NAV = '<nav id="nav-part">\n<a href="/">Top</a>\n</nav>\n';
const INNER = '<section id="inner-layout">\n<kumito-slot></kumito-slot>\n</section>\n';
const SHARED_TREE: Tree = {
  'layout.html': ORIGINS_LAYOUT,
  'docs/layout.html': INNER,
  'index.html': '<title>Index page</title>\n<kumito-include src="nav"></kumito-include>\n<p>index</p>\n<kumito-include src="nav"></kumito-include>\n',
  'about.html': '<!doctype html>\n<title>About page</title>\n<kumito-include src="nav"></kumito-include>\n<p>about</p>\n<kumito-include src="nav"></kumito-include>\n',
  'docs/b.html': '<title>Docs B</title>\n<p>docs b</p>\n',
  'docs/c.html': '<title>Docs C</title>\n<kumito-include src="nav"></kumito-include>\n',
  '404.html': '<title>Not found</title>\n<p>missing</p>\n',
  '_parts/nav.html': NAV,
};
const SHARED_PATHS = ['layout.html', 'docs/layout.html', 'index.html', 'about.html', 'docs/b.html', 'docs/c.html', '404.html', '_parts/nav.html'];

test('T2/S1-2 (#41): sourceDiagnostics indexes only the files it locates, through the shared locator', async (t) => {
  const { config, site } = await loadTree(t, SHARED_TREE);
  const { positions, seen } = recorder();
  const locate = createLocator(config, positions);
  assert.deepEqual(seen, [], 'creating a locator indexes nothing (L-2)');
  const diagnostics = sourceDiagnostics(locate, site);
  assert.deepEqual(diagnostics.map((d) => [d.ruleId, d.locations]), [
    ['core/page-document', [at('about.html', textOf(site, 'about.html'), '<!doctype html>')]],
  ]);
  assert.deepEqual(seen, [textOf(site, 'about.html')], 'only the page with a located record was indexed, once');
});

test('T2 (#41): one locator over sourceDiagnostics then composePages indexes every located file exactly once', async (t) => {
  const { config, configName, site } = await loadTree(t, SHARED_TREE);
  const { positions, seen } = recorder();
  const locate = createLocator(config, positions);
  const source = sourceDiagnostics(locate, site);
  const composed = composePages(locate, site);

  const duplicates = seen.filter((text, i) => seen.indexOf(text) !== i);
  assert.deepEqual(duplicates, [], `no file indexed twice; indexed: ${summarize(seen)}`);
  assert.deepEqual(sortedCopy(seen), sortedCopy(SHARED_PATHS.map((p) => textOf(site, p))), 'every file used by a composition is indexed once: shared outer layout, inner layout, pages, part included 6 times');

  const expected = composeSite(config, configName, site);
  assert.equal(expected.pages.length, 5, summarize(expected.diagnostics));
  assert.deepEqual([...source, ...composed.diagnostics], expected.diagnostics, 'same diagnostics as composeSite');
  assert.deepEqual(composed.compositions.map((c) => c.page), expected.pages, 'same pages (html and origins) as composeSite');
});

test('T2 (#41): a fresh locator starts with an empty index; files are keyed by object, not reused across locators', async (t) => {
  const { config, site } = await loadTree(t, SHARED_TREE);
  const first = recorder();
  composePages(createLocator(config, first.positions), site);
  const second = recorder();
  composePages(createLocator(config, second.positions), site);
  assert.ok(first.seen.length > 0);
  assert.deepEqual(second.seen, first.seen, 'the second locator indexes the same files again, in the same order');
});

// ------------------------------------------------------------------ Locator contract (L-2 to L-5)

const CRLF_TEXT = 'a\r\nb\r\n😀x';

test('L-3 (#41): Locator.source equals the positionsOf conversion with the srcDir-prefixed path', async (t) => {
  const { config, site } = await loadTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  const base = site.files.find((f) => f.path === 'index.html') as SourceFile;
  const file: SourceFile = { ...base, text: CRLF_TEXT };
  const { positions, seen } = recorder();
  const locate = createLocator(config, positions);
  assert.equal(locate.config, config, 'the locator exposes the config it was created with');
  const x = CRLF_TEXT.indexOf('x');
  assert.deepEqual(locate.source(file, x, x + 1), { file: 'src/index.html', start: { line: 3, column: 2 }, end: { line: 3, column: 3 } });
  assert.deepEqual(locate.source(file, 0, CRLF_TEXT.length), { file: 'src/index.html', start: { line: 1, column: 1 }, end: { line: 3, column: 3 } });
  assert.deepEqual(locate.source(file, 1, 3), { file: 'src/index.html', start: { line: 1, column: 2 }, end: { line: 2, column: 1 } }, 'CR is a column, only LF ends a line');
  const low = CRLF_TEXT.indexOf('😀') + 1;
  assert.deepEqual(locate.source(file, low, low), { file: 'src/index.html', start: { line: 3, column: 1 }, end: { line: 3, column: 1 } }, 'an offset inside a surrogate pair maps to the pair start');
  for (let s = 0; s <= CRLF_TEXT.length; s += 1) {
    const expected = { file: 'src/index.html', start: positionsOf(CRLF_TEXT)(s), end: positionsOf(CRLF_TEXT)(CRLF_TEXT.length) };
    assert.deepEqual(locate.source(file, s, CRLF_TEXT.length), expected, `offset ${s}`);
  }
  assert.deepEqual(seen, [CRLF_TEXT], 'all lookups above reused one index');
});

test('L-3 (#41): a file with null text is located in the empty string; a nested srcDir prefixes the path', async (t) => {
  const root = scratchProject(t, {
    'kumito.config.jsonc': JSON.stringify({ siteUrl: SITE_URL, srcDir: 'site/pages' }),
    'site/pages/layout.html': ORIGINS_LAYOUT,
    'site/pages/index.html': '<title>Home</title>\n<p>x</p>\n',
  });
  const { config, site } = await loadAt(root);
  assert.equal(config.srcDir, 'site/pages');
  const base = site.files.find((f) => f.path === 'index.html') as SourceFile;
  const { positions, seen } = recorder();
  const locate = createLocator(config, positions);
  assert.deepEqual(locate.source({ ...base, text: null }, 0, 0), { file: 'site/pages/index.html', start: { line: 1, column: 1 }, end: { line: 1, column: 1 } });
  assert.deepEqual(seen, ['']);
});

test('L-4 (#41): an offset outside the text throws RangeError from source; the locator stays usable', async (t) => {
  const { config, site } = await loadTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  const base = site.files.find((f) => f.path === 'index.html') as SourceFile;
  const file: SourceFile = { ...base, text: 'abc' };
  const { positions, seen } = recorder();
  const locate = createLocator(config, positions);
  for (const [s, e] of [[-1, 0], [0, 4], [4, 4], [0.5, 1], [0, Number.NaN]] as const) {
    assert.throws(() => locate.source(file, s, e), RangeError, `offsets ${s}, ${e}`);
  }
  assert.deepEqual(locate.source(file, 3, 3), { file: 'src/index.html', start: { line: 1, column: 4 }, end: { line: 1, column: 4 } });
  assert.ok(seen.length <= 1, `a throwing lookup does not force a rebuild: ${summarize(seen)}`);
});

test('L-2/L-5 (#41): two SourceFile objects are indexed separately; the locator never writes to a file or the config', async (t) => {
  const { config, site } = await loadTree(t, { 'index.html': '<title>Home</title>\n<p>x</p>\n' });
  const base = site.files.find((f) => f.path === 'index.html') as SourceFile;
  const a = Object.freeze({ ...base, text: 'one\ntwo' });
  const b = Object.freeze({ ...base, text: 'x\ny\nz' });
  const frozenConfig = Object.freeze({ ...config });
  const { positions, seen } = recorder();
  const locate = createLocator(frozenConfig, positions);
  assert.deepEqual(locate.source(a, 4, 7), { file: 'src/index.html', start: { line: 2, column: 1 }, end: { line: 2, column: 4 } });
  assert.deepEqual(locate.source(b, 4, 5), { file: 'src/index.html', start: { line: 3, column: 1 }, end: { line: 3, column: 2 } });
  assert.deepEqual(locate.source(a, 0, 3), { file: 'src/index.html', start: { line: 1, column: 1 }, end: { line: 1, column: 4 } });
  assert.deepEqual(seen, ['one\ntwo', 'x\ny\nz'], 'one index per SourceFile object, built on first lookup');
  assert.deepEqual(Object.keys(a), Object.keys(base));
});

// ------------------------------------------------------------------ T3 output bytes (REQ-004, REQ-005 a)

function expectedComposed(n: number): string {
  return '<!DOCTYPE html><html lang="en"><head>\n<title>Home</title>\n</head>\n<body>\n<header id="top">Site</header>\n\n' +
    '<p id="x">Hello</p>\n'.repeat(n) + '\n\n\n</body></html>';
}

const GENERATED_HEAD = '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\'; img-src \'self\' data:; font-src \'self\' data:; media-src \'self\' data:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'self\'"><meta name="referrer" content="strict-origin-when-cross-origin">';

function expectedEmitted(n: number): string {
  return `<!DOCTYPE html><html lang="en"><head>${GENERATED_HEAD}\n<title>Home</title>\n` +
    '<link rel="canonical" href="https://example.com/"><meta property="og:url" content="https://example.com/"><meta property="og:title" content="Home"></head>\n' +
    '<body>\n<header id="top">Site</header>\n\n' + '<p id="x">Hello</p>\n'.repeat(n) + '\n\n\n</body></html>';
}

test('T3 (#41): the repeated-element page composes to the same html bytes (N = 0, 1, 3, 200)', async () => {
  const loaded = await loadAt(ROOT);
  for (const n of [0, 1, 3, 200]) {
    const result = composeSite(loaded.config, loaded.configName, withFile(loaded.site, 'index.html', (f) => ({ ...f, text: repeated(n) })));
    assertOnePageNoDiagnostics(result, `N = ${n}`);
    assert.equal(result.pages[0]?.page, 'index.html');
    assert.equal(result.pages[0]?.html, expectedComposed(n), `N = ${n}`);
  }
});

test('T3 (#41): the emitted index.html bytes of the repeated-element project are unchanged (N = 3, 200)', async (t) => {
  for (const n of [3, 200]) {
    const run = await runTree(t, { 'layout.html': ORIGINS_LAYOUT, 'index.html': repeated(n) });
    assert.deepEqual(run.result.diagnostics, [], `N = ${n}`);
    assert.deepEqual(run.result.files.map((f) => f.path), ['index.html', 'sitemap.xml']);
    assert.equal(fileText(run, 'index.html'), expectedEmitted(n), `N = ${n}`);
  }
});

test('T3 (#41): the compose-origins fixture still composes to the same html', async () => {
  const { result } = await composeAt(ROOT);
  assert.deepEqual(result.diagnostics, []);
  assert.equal(result.pages[0]?.html,
    '<!DOCTYPE html><html lang="en"><head>\n<title>Origins</title>\n</head>\n<body>\n<header id="top">Site</header>\n\n' +
    '<main id="top">\n<section class="wrap">\n<main>Extra</main>\n\n</section>\n\n</main>\n\n\n\n</body></html>');
});

// ------------------------------------------------------------------ T4 origins (REQ-004, REQ-005 b)

/** Every origin of the repeated page, in walk order, from `at` (S1-1). */
function expectedOrigins(n: number): Origin[] {
  const page = repeated(n);
  const L = (needle: string, nth = 0) => own(at('layout.html', ORIGINS_LAYOUT, needle, nth));
  const P = (needle: string, nth = 0) => own(at('index.html', page, needle, nth));
  const list: Origin[] = [
    L('<html lang="en">'), L('lang="en"'), L('<head>'), L('\n', 2), L('<title>'), P('Home'), L('\n', 3), L('\n', 4),
    L('<body>'), L('\n', 5), L('<header id="top">'), L('id="top"'), L('Site'),
    // The layout newline after </header> merges with the page newline after </title> and keeps the layout origin.
    L('\n', 6),
  ];
  for (let i = 0; i < n; i += 1) {
    // Page newline 0 follows </title>; newline i + 1 follows the i-th paragraph.
    list.push(P('<p id="x">', i), P('id="x"', i), P('Hello', i), P('\n', i + 1));
  }
  return list;
}

test('T4/S1-1 (#41): every origin of the repeated-element page equals its independently computed location (N = 1, 3, 200)', async () => {
  const loaded = await loadAt(ROOT);
  for (const n of [1, 3, 200]) {
    const result = composeSite(loaded.config, loaded.configName, withFile(loaded.site, 'index.html', (f) => ({ ...f, text: repeated(n) })));
    assertOnePageNoDiagnostics(result, `N = ${n}`);
    const origins = result.pages[0]?.origins ?? [];
    const expected = expectedOrigins(n);
    const pageOrigins = origins.filter((o) => o.file === 'src/index.html');
    assert.equal(pageOrigins.length, 1 + 4 * n, `N = ${n}: page-file origins (title text plus 4 per paragraph)`);
    assert.deepEqual(pageOrigins, expected.filter((o) => o.file === 'src/index.html'), `N = ${n}: page-file origins`);
    assert.deepEqual(pageOrigins[0], own({ file: 'src/index.html', start: { line: 1, column: 8 }, end: { line: 1, column: 12 } }), 'the title text Home is first');
    assert.deepEqual(origins, expected, `N = ${n}: all origins in walk order`);
  }
});

const CRLF_LAYOUT = '<!doctype html>\r\n<html lang="en">\r\n<head>\r\n<title>%s</title>\r\n</head>\r\n<body>\r\n<p>😀<b id="l">L😀</b></p>\r\n<kumito-slot></kumito-slot>\r\n</body>\r\n</html>\r\n';
const CRLF_PAGE = '<title>Astral 😀</title>\r\n<p>😀😀<i class="c">T</i> 😀 <kumito-include src="nav"></kumito-include></p>\r\n<div>😀\r\n<kumito-include src="nav"></kumito-include></div>';
const CRLF_PART = '<span>😀</span><a href="/x" id="n">Nav😀</a>\r\n<em>e</em>';

test('T4 (#41): CRLF and astral characters: element, attribute, text and include-chain origins', async (t) => {
  const { result } = await composeTree(t, { 'layout.html': CRLF_LAYOUT, 'index.html': CRLF_PAGE, '_parts/nav.html': CRLF_PART });
  assert.deepEqual(result.diagnostics, []);
  const c = compositionOf(result.compositions, 'index.html');
  const calls = [at('index.html', CRLF_PAGE, '<kumito-include src="nav">', 0), at('index.html', CRLF_PAGE, '<kumito-include src="nav">', 1)];
  assert.deepEqual(calls[0], { file: 'src/index.html', start: { line: 2, column: 27 }, end: { line: 2, column: 53 } }, 'helper sanity: code-point columns after three emoji');

  assert.deepEqual(spanFor(c, 'element', '<b id="l">').origin, own(at('layout.html', CRLF_LAYOUT, '<b id="l">')));
  assert.deepEqual(spanFor(c, 'attribute', 'id="l"').origin, own(at('layout.html', CRLF_LAYOUT, 'id="l"')));
  assert.deepEqual(spanFor(c, 'text', 'L😀').origin, own(at('layout.html', CRLF_LAYOUT, 'L😀')));
  assert.deepEqual(spanFor(c, 'text', 'Astral 😀').origin, own(at('index.html', CRLF_PAGE, 'Astral 😀')));
  assert.deepEqual(spanFor(c, 'element', '<i class="c">').origin, own(at('index.html', CRLF_PAGE, '<i class="c">')));
  assert.deepEqual(spanFor(c, 'attribute', 'class="c"').origin, own(at('index.html', CRLF_PAGE, 'class="c"')));
  assert.deepEqual(spanFor(c, 'text', 'T').origin, own(at('index.html', CRLF_PAGE, 'T')));
  for (const nth of [0, 1]) {
    const chain = [chainEntry(calls[nth] as Location)];
    assert.deepEqual(spanFor(c, 'element', '<a href="/x" id="n">', nth).origin, { ...at('_parts/nav.html', CRLF_PART, '<a href="/x" id="n">'), includeChain: chain });
    assert.deepEqual(spanFor(c, 'attribute', 'href="/x"', nth).origin, { ...at('_parts/nav.html', CRLF_PART, 'href="/x"'), includeChain: chain });
    assert.deepEqual(spanFor(c, 'attribute', 'id="n"', nth).origin, { ...at('_parts/nav.html', CRLF_PART, 'id="n"'), includeChain: chain });
    assert.deepEqual(spanFor(c, 'text', 'Nav😀', nth).origin, { ...at('_parts/nav.html', CRLF_PART, 'Nav😀'), includeChain: chain });
    assert.deepEqual(spanFor(c, 'element', '<em>', nth).origin, { ...at('_parts/nav.html', CRLF_PART, '<em>'), includeChain: chain });
    const e = CRLF_PART.indexOf('<em>') + '<em>'.length;
    assert.deepEqual(spanFor(c, 'text', 'e', nth).origin, { file: 'src/_parts/nav.html', start: positionAt(CRLF_PART, e), end: positionAt(CRLF_PART, e + 1), includeChain: chain }, 'text on the last line without a newline');
    assert.deepEqual(locationsOf(spanFor(c, 'element', '<em>', nth).origin), [at('_parts/nav.html', CRLF_PART, '<em>'), calls[nth]]);
  }
  assert.deepEqual(spanFor(c, 'element', '<em>', 1).origin.start, { line: 2, column: 1 }, 'CRLF: the part line after \\r\\n starts at column 1');
});

// ------------------------------------------------------------------ T5 diagnostic positions (REQ-004, REQ-005 c)

const DIAG_PAGE = '<title>A😀</title>\r\n😀<!doctype html>😀<html>\r\n<p>😀 x</p>\r\n😀<title>B</title>\r\n<p>😀<kumito-include src="missing"></kumito-include><kumito-include src="nav"></kumito-include></p>';
const DIAG_PART = '😀<b>n</b>\r\n😀<kumito-include src="gone"></kumito-include>';

test('T5 (#41): source-stage and composed-stage diagnostic positions in a CRLF/astral page', async (t) => {
  const { result } = await composeTree(t, { 'layout.html': CRLF_LAYOUT, 'index.html': DIAG_PAGE, '_parts/nav.html': DIAG_PART });
  const P = (needle: string, nth = 0) => at('index.html', DIAG_PAGE, needle, nth);
  const call = P('<kumito-include src="nav">');
  assert.deepEqual(P('<!doctype html>'), { file: 'src/index.html', start: { line: 2, column: 2 }, end: { line: 2, column: 17 } }, 'helper sanity');
  assert.deepEqual(result.diagnostics.map((d) => ({ ruleId: d.ruleId, stage: d.stage, locations: d.locations, actual: d.actual, expected: d.expected, message: d.message })), [
    { ruleId: 'core/page-document', stage: 'source', locations: [P('<!doctype html>')], actual: null, expected: null, message: 'Document construct is not allowed in a fragment: doctype' },
    { ruleId: 'core/page-document', stage: 'source', locations: [P('<html>')], actual: null, expected: null, message: 'Document construct is not allowed in a fragment: html' },
    { ruleId: 'core/head-position', stage: 'source', locations: [P('<title>', 1)], actual: null, expected: null, message: 'Title and meta elements must be in the page head region' },
    { ruleId: 'core/duplicate-title', stage: 'source', locations: [P('<title>', 1), P('<title>', 0)], actual: null, expected: null, message: 'Page contains more than one title' },
    { ruleId: 'core/include-missing', stage: 'composed', locations: [P('<kumito-include src="missing">')], actual: null, expected: null, message: 'Included part does not exist: "missing"' },
    { ruleId: 'core/include-missing', stage: 'composed', locations: [at('_parts/nav.html', DIAG_PART, '<kumito-include src="gone">'), call], actual: null, expected: null, message: 'Included part does not exist: "gone"' },
  ]);
  assert.equal(result.pages.length, 1, 'include-missing does not make composition impossible');
});

test('T5 (#41): layout and part source rules keep their positions (slot-count, head-position, include-syntax, title-template)', async (t) => {
  const layout = '<!doctype html>\r\n<html>\r\n<head>\r\n<title>😀 none</title>\r\n</head>\r\n<body>😀<kumito-slot></kumito-slot>\r\n😀<kumito-slot></kumito-slot></body>\r\n</html>';
  const part = '😀<title>t</title>\r\n<kumito-bogus></kumito-bogus>';
  const { result } = await composeTree(t, { 'layout.html': layout, 'index.html': '<title>Home</title>\n<kumito-include src="p"></kumito-include>\n', '_parts/p.html': part });
  const L = (needle: string, nth = 0) => at('layout.html', layout, needle, nth);
  const Q = (needle: string, nth = 0) => at('_parts/p.html', part, needle, nth);
  const source = result.diagnostics.filter((d) => d.stage === 'source').map((d) => ({ ruleId: d.ruleId, locations: d.locations, actual: d.actual, expected: d.expected }));
  assert.deepEqual(sortedCopy(source.map((d) => JSON.stringify(d))), sortedCopy([
    { ruleId: 'core/slot-count', locations: [L('<kumito-slot>', 1), L('<kumito-slot>', 0)], actual: '2', expected: '= 1' },
    { ruleId: 'core/title-template', locations: [L('<title>')], actual: '0', expected: '= 1' },
    { ruleId: 'core/include-syntax', locations: [Q('<kumito-bogus>')], actual: null, expected: null },
    { ruleId: 'core/head-position', locations: [Q('<title>')], actual: null, expected: null },
  ].map((d) => JSON.stringify(d))));
});

// C1-1 (#41): parse5 ends an unterminated doctype at EOF one past the text (endOffset = text.length + 1).
// Every expected value below was recorded from composeSite at 2f4fb28 (before the change).

/** composeSite on the compose-origins fixture with only the in-memory `path` replaced by `text`. */
async function composeOriginsWith(path: string, text: string): Promise<ComposeResult> {
  const loaded = await loadAt(ROOT);
  const site = withFile(loaded.site, path, (original) => ({ ...original, text }));
  return composeSite(loaded.config, loaded.configName, site);
}

function doctypeAt(file: string, line: number, column: number, endLine: number, endColumn: number): object {
  return {
    ruleId: 'core/page-document', severity: 'error', stage: 'source', message: 'Document construct is not allowed in a fragment: doctype',
    locations: [{ file, start: { line, column }, end: { line: endLine, column: endColumn } }], actual: null, expected: null, fix: null,
  };
}

const EMPTY_HOME = '<!DOCTYPE html><html lang="en"><head>\n<title>Home</title>\n</head>\n<body>\n<header id="top">Site</header>\n\n\n\n\n</body></html>';

test('C1-1 (#41): a page ending in an unterminated `<!DOCTYPE` keeps one page and the doctype diagnostic at 2:1-2:10 (no kumito/internal)', async () => {
  const text = '<title>Home</title>\n<!DOCTYPE';
  assert.equal(text.length, 29, 'fixture: parse5 reports endOffset 30 for this doctype');
  const result = await composeOriginsWith('index.html', text);
  assert.deepEqual(result.diagnostics, [doctypeAt('src/index.html', 2, 1, 2, 10)]);
  assert.deepEqual(result.pages.map((p) => [p.page, p.html]), [['index.html', EMPTY_HOME]], 'output bytes unchanged');
});

test('C1-1 (#41): unterminated EOF doctypes in a page keep their 2f4fb28 positions and output bytes', async () => {
  const cases: { text: string; diagnostics: object[]; html: string }[] = [
    { text: '<title>Home</title>\n<!doctype html', diagnostics: [doctypeAt('src/index.html', 2, 1, 2, 15)], html: EMPTY_HOME },
    { text: '<title>Home</title>\n<!DOCTYPE html PUBLIC "x', diagnostics: [doctypeAt('src/index.html', 2, 1, 2, 25)], html: EMPTY_HOME },
    {
      text: '<title>Home</title>\r\n😀<!DOCTYPE', diagnostics: [doctypeAt('src/index.html', 2, 2, 2, 11)],
      html: '<!DOCTYPE html><html lang="en"><head>\n<title>Home</title>\n</head>\n<body>\n<header id="top">Site</header>\n\n😀\n\n\n</body></html>',
    },
    {
      text: '<title>Home</title>\n<p id="x">Hello</p>\n<!DOCTYPE', diagnostics: [doctypeAt('src/index.html', 3, 1, 3, 10)],
      html: '<!DOCTYPE html><html lang="en"><head>\n<title>Home</title>\n</head>\n<body>\n<header id="top">Site</header>\n\n<p id="x">Hello</p>\n\n\n\n</body></html>',
    },
    {
      text: '<!DOCTYPE',
      diagnostics: [doctypeAt('src/index.html', 1, 1, 1, 10), {
        ruleId: 'core/missing-title', severity: 'error', stage: 'source', message: 'Page has no title',
        locations: [{ file: 'src/index.html', start: { line: 1, column: 1 }, end: { line: 1, column: 1 } }], actual: null, expected: null, fix: null,
      }],
      html: '<!DOCTYPE html><html lang="en"><head>\n<title></title>\n</head>\n<body>\n<header id="top">Site</header>\n\n\n\n</body></html>',
    },
  ];
  for (const c of cases) {
    const result = await composeOriginsWith('index.html', c.text);
    assert.deepEqual(result.diagnostics, c.diagnostics, `diagnostics of ${summarize(c.text)}`);
    assert.deepEqual(result.pages.map((p) => [p.page, p.html]), [['index.html', c.html]], `pages of ${summarize(c.text)}`);
  }
});

test('C1-1 (#41): a part ending in an unterminated doctype keeps one page and the doctype diagnostic in the part', async () => {
  const origins = (extra: string) => '<!DOCTYPE html><html lang="en"><head>\n<title>Origins</title>\n</head>\n<body>\n<header id="top">Site</header>\n\n' +
    `<main id="top">\n<section class="wrap">\n${extra}\n</section>\n\n</main>\n\n\n\n</body></html>`;
  const cases: { text: string; diagnostics: object[]; html: string }[] = [
    { text: '<!DOCTYPE', diagnostics: [doctypeAt('src/_parts/extra.html', 1, 1, 1, 10)], html: origins('') },
    { text: '<main>Extra</main>\n<!doctype html', diagnostics: [doctypeAt('src/_parts/extra.html', 2, 1, 2, 15)], html: origins('<main>Extra</main>\n') },
  ];
  for (const c of cases) {
    const result = await composeOriginsWith('_parts/extra.html', c.text);
    assert.deepEqual(result.diagnostics, c.diagnostics, `diagnostics of ${summarize(c.text)}`);
    assert.deepEqual(result.pages.map((p) => [p.page, p.html]), [['index.html', c.html]], `pages of ${summarize(c.text)}`);
  }
});

// ------------------------------------------------------------------ T6 invariants (REQ-001 E-5, REQ-004)

test('T6/S1-4 (#41): a second composeSite call on the same SiteModel builds its index again and gives equal results', async () => {
  const loaded = await loadAt(ROOT);
  let reads = 0;
  const text = repeated(30);
  const site = withFile(loaded.site, 'index.html', (original) => {
    const { text: _dropped, ...rest } = original;
    return { ...rest, get text(): string { reads += 1; return text; } } as SourceFile;
  });
  const first = composeSite(loaded.config, loaded.configName, site);
  const firstReads = reads;
  reads = 0;
  const second = composeSite(loaded.config, loaded.configName, site);
  assertOnePageNoDiagnostics(first, 'first call');
  assert.ok(reads > 0, 'the second call reads the text again (nothing retained across calls)');
  assert.equal(reads, firstReads, 'the second call does exactly the same reads as the first');
  assert.deepEqual(second.pages, first.pages);
  assert.deepEqual(second.diagnostics, first.diagnostics);
  assert.equal(second.pages[0]?.html, first.pages[0]?.html);
  assert.notEqual(second.compositions[0]?.document, first.compositions[0]?.document, 'each call parses afresh');
});

test('T6/S1-4 (#41): a converter retained across calls would give stale positions; the second call sees the new text', async () => {
  const loaded = await loadAt(ROOT);
  let text = repeated(2);
  const site = withFile(loaded.site, 'index.html', (original) => {
    const { text: _dropped, ...rest } = original;
    return { ...rest, get text(): string { return text; } } as SourceFile;
  });
  composeSite(loaded.config, loaded.configName, site);
  text = '\n\n\n' + repeated(2);
  const after = composeSite(loaded.config, loaded.configName, site);
  assertOnePageNoDiagnostics(after, 'second call');
  const pageOrigins = (after.pages[0]?.origins ?? []).filter((o) => o.file === 'src/index.html');
  assert.deepEqual(pageOrigins[0], own(at('index.html', text, 'Home')));
  assert.deepEqual(pageOrigins[1], own(at('index.html', text, '<p id="x">')), 'positions come from the text of this call (line 5), not from an index kept from the previous call');
});

test('T6 (#41): composeSite on frozen inputs gives the same result: no property is written to SourceFile, SiteModel or config', async (t) => {
  const { config, configName, site } = await loadTree(t, SHARED_TREE);
  const expected = composeSite(config, configName, site);
  const frozenFiles = site.files.map((f) => Object.freeze({ ...f }));
  const frozenSite: SiteModel = Object.freeze({ files: Object.freeze(frozenFiles) as unknown as SourceFile[], layoutsFor: (p: string) => site.layoutsFor(p) });
  const frozenConfig = Object.freeze({ ...config });
  const got = composeSite(frozenConfig, configName, frozenSite);
  assert.deepEqual(got.diagnostics, expected.diagnostics, `no runtime fault from a write to a frozen input: ${summarize(got.diagnostics)}`);
  assert.deepEqual(got.pages, expected.pages);
  site.files.forEach((f, i) => assert.deepEqual(Object.keys(frozenFiles[i] as SourceFile), Object.keys(f), `${f.path}: no added key`));
});

test('T6 (#41): a layout with invalid UTF-8 (text null) is never indexed and gives the same result as before', async (t) => {
  const tree: Tree = { 'layout.html': new Uint8Array([0x3c, 0xff, 0xfe, 0x3e]), 'index.html': '<title>Home</title>\n<p>x</p>\n', 'about.html': '<!doctype html><title>A</title>\n' };
  const { config, configName, site } = await loadTree(t, tree);
  assert.equal(site.files.find((f) => f.path === 'layout.html')?.text, null, 'fixture: the layout has no text');
  const result = composeSite(config, configName, site);
  assert.deepEqual(result.pages, [], 'no page is composable without its layout text');
  assert.deepEqual(result.diagnostics, [{
    ruleId: 'core/page-document', severity: 'error', stage: 'source', message: 'Document construct is not allowed in a fragment: doctype',
    locations: [{ file: 'src/about.html', start: { line: 1, column: 1 }, end: { line: 1, column: 16 } }], actual: null, expected: null, fix: null,
  }]);
  const { positions, seen } = recorder();
  const locate = createLocator(config, positions);
  sourceDiagnostics(locate, site);
  composePages(locate, site);
  assert.deepEqual(seen, [textOf(site, 'about.html')], 'only about.html was located; the null-text layout and the uncomposed index.html were not indexed');
});

test('T6 (#41): equal inputs loaded twice give deep-equal results across the CRLF, shared and repeated cases', async (t) => {
  for (const tree of [SHARED_TREE, { 'layout.html': CRLF_LAYOUT, 'index.html': DIAG_PAGE, '_parts/nav.html': DIAG_PART }]) {
    const a = await loadTree(t, tree);
    const b = await loadTree(t, tree);
    const ra = composeSite(a.config, a.configName, a.site);
    const rb = composeSite(b.config, b.configName, b.site);
    assert.ok(ra.pages.length > 0);
    assert.deepEqual(rb.pages, ra.pages);
    assert.deepEqual(rb.diagnostics, ra.diagnostics);
  }
});
