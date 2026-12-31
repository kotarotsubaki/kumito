/*
 * TEST-25, TEST-52 (SPEC-28, SPEC-31, SPEC-40; REQ-016 to REQ-019): stages, detector
 * dispatch, runtime faults, cross-page merging, provenance mapping and the output form.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { locateComposed, type CheckContext, type Detector, type Finding } from '../src/check/detector.ts';
import { runChecks, type RunChecksInput } from '../src/check/index.ts';
import { loadRegistry } from '../src/check/registry.ts';
import { internalError, ioError, outcomeOf, renderJson } from '../src/config/diagnostics.ts';
import type { OriginSpan } from '../src/compose/origins.ts';
import type { Location } from '../src/types.ts';
import {
  composedMatches, extension, finding, inputOf, ofRule, project, registryOf, run, runAt, textDetector, wholeFileAt,
  wholeFiles, HTML_KINDS,
} from './helpers/check.ts';
import { at, wholeFile } from './helpers/compose.ts';

const page = (id: string, check: (ctx: CheckContext) => Finding[] | Promise<Finding[]>): Detector => ({ id, scope: 'page', check });
const once = (id: string, check: (ctx: CheckContext) => Finding[]): Detector => ({ id, scope: 'once', check });

const FOREIGN = '<title>Home</title>\n<!-- htmlhint -->\n<h1>Home</h1>\n';

describe('stages follow the catalog check stage (TEST-25)', () => {
  test('source, composed and site, whatever the detector wrote; positions 1:1 and none', async (t) => {
    const found = await run(t, {
      detectors: [
        { id: 'files/max-size', scope: 'file', check: (ctx) => (ctx.file?.path === 'index.html' ? [finding('files/max-size', [wholeFileAt(ctx, 'index.html')], { stage: 'site' })] : []) },
        page('html/single-main', (ctx) => [finding('html/single-main', [wholeFileAt(ctx, 'index.html')], { stage: 'source' })]),
        once('files/max-pages', () => [finding('files/max-pages', [], { stage: 'source' })]),
      ],
    });
    assert.deepEqual(
      found.map((d) => [d.ruleId, d.stage, d.severity, d.locations]),
      [
        ['files/max-pages', 'site', 'error', []],
        ['files/max-size', 'source', 'error', [wholeFile('index.html')]],
        ['html/single-main', 'composed', 'error', [wholeFile('index.html')]],
      ],
    );
    assert.equal(outcomeOf(found, false), 'fail');
  });

  test('upstream findings keep their shape and catalog stage', async (t) => {
    const input = await inputOf(project(t, { 'Bad_Name.html': '<title>B</title>\n' }));
    assert.equal(input.siteDiagnostics[0]?.ruleId, 'files/name-chars');
    assert.deepEqual(await runChecks(input, { registry: registryOf() }), input.siteDiagnostics);
    assert.equal(input.siteDiagnostics[0]?.stage, 'source');
  });

  test('the base project has no finding at all', async (t) => {
    const found = await run(t);
    assert.deepEqual(found, []);
    assert.equal(outcomeOf(found, false), 'pass');
  });

  const redirects = { '/a/': '/b/', '/b/': '/' };
  for (const [name, config, count] of [
    ['on at the default level', {}, 1],
    ['dropped when "off"', { rules: { 'site/redirect-chain': 'off' } }, 0],
    ['dropped where the catalog level is null', { levels: { site: 'relaxed' } }, 0],
  ] as const) {
    test(`an upstream finding of a stoppable rule is ${name}`, async (t) => {
      const found = await run(t, { config: { redirects, ...config } });
      assert.equal(ofRule(found, 'site/redirect-chain').length, count);
    });
  }
});

describe('limit values and options (REQ-018)', () => {
  test('the detector gets the resolved options; actual is the measured value, expected "<= limit"', async (t) => {
    let seen: unknown;
    const detector: Detector = {
      id: 'files/max-size',
      scope: 'file',
      check(ctx, options) {
        const file = ctx.file;
        if (file?.path !== 'index.html') return [];
        seen = [options, ctx.resolved('files/max-size').level];
        const max = (options.max as { html: number }).html;
        return [finding('files/max-size', [wholeFileAt(ctx, file.path)], { actual: String(file.bytes.length), expected: `<= ${max}` })];
      },
    };
    const found = await run(t, { config: { rules: { 'files/max-size': { max: { html: 10 } } } }, detectors: [detector] });
    assert.deepEqual(seen, [{ max: { html: 10, css: 65536, image: 524288, font: 262144, other: 5242880 } }, 'strict']);
    assert.deepEqual(found.map((d) => [d.actual, d.expected, d.locations]), [['34', '<= 10', [wholeFile('index.html')]]]);
  });
});

describe('detector dispatch', () => {
  test('file: once per source file; page: once per composition; once: once; synchronous or not', async (t) => {
    const files: string[] = [];
    const pages: string[] = [];
    let calls = 0;
    const input = await inputOf(project(t, { 'two.html': '<title>T</title>\n', '404.html': '<title>N</title>\n', 'a.txt': 'x' }));
    const registry = registryOf([
      { id: 'files/name-length', scope: 'file', check: (ctx) => (files.push(ctx.file?.path ?? ''), []) },
      page('html/single-main', async (ctx) => {
        assert.equal(ctx.composed, ctx.composition?.page);
        assert.equal(ctx.file?.path, ctx.composed?.page);
        pages.push(ctx.composed?.page ?? '');
        return [];
      }),
      once('site/orphan-page', (ctx) => {
        calls += 1;
        assert.deepEqual(ctx.config, input.config);
        assert.deepEqual(ctx.site.files, input.site.files);
        assert.deepEqual(ctx.pages, input.compose.pages);
        assert.deepEqual(ctx.compositions, input.compose.compositions);
        assert.equal(ctx.broken.size, 0);
        assert.equal(ctx.resolved('css/no-qualified-type').level, null);
        return [];
      }),
    ]);
    assert.deepEqual(await runChecks(input, { registry }), []);
    assert.deepEqual(files.sort(), input.site.files.map((f) => f.path).sort());
    assert.deepEqual(pages.sort(), ['404.html', 'index.html', 'two.html']);
    assert.equal(calls, 1);
  });

  test('a rule that is off, or off at its level, is not run; a level name enables it', async (t) => {
    let runs = 0;
    const counting: Detector = { id: 'css/no-qualified-type', scope: 'once', check: () => ((runs += 1), []) };
    await run(t, { detectors: [counting] });
    await run(t, { config: { levels: { css: 'strict' }, rules: { 'css/no-qualified-type': 'off' } }, detectors: [counting] });
    assert.equal(runs, 0);
    await run(t, { config: { rules: { 'css/no-qualified-type': 'strict' } }, detectors: [counting] });
    assert.equal(runs, 1);
  });

  test('runChecks does not mutate its input and gives the same result twice', async (t) => {
    const input = await inputOf(project(t, { 'index.html': FOREIGN, 'Bad_Name.html': '<title>B</title>\n' }));
    const snapshot = (i: RunChecksInput) =>
      structuredClone([i.config, i.siteDiagnostics, i.compose.diagnostics, i.compose.pages, i.site.files]);
    const before = snapshot(input);
    const registry = registryOf([textDetector('html/no-empty-href', /href="#main"/g, HTML_KINDS)]);
    const first = await runChecks(input, { registry });
    assert.deepEqual(await runChecks(input, { registry }), first);
    assert.deepEqual(snapshot(input), before);
  });
});

describe('runtime faults (SPEC-31)', () => {
  const reporting = () => registryOf([wholeFiles('files/name-length', 'file')]);

  for (const [name, fault, where] of [
    ['from the resolver', ioError('I/O fault: x'), 'siteDiagnostics'],
    ['from the composer', internalError('internal fault: y'), 'compose'],
  ] as const) {
    test(`an upstream runtime fault ${name} is returned alone and untouched (exit 2)`, async (t) => {
      const input = await inputOf(project(t, { 'index.html': FOREIGN }));
      const faulty: RunChecksInput =
        where === 'compose'
          ? { ...input, compose: { pages: [], compositions: [], diagnostics: [fault] } }
          : { ...input, siteDiagnostics: [...input.siteDiagnostics, fault] };
      const found = await runChecks(faulty, { registry: reporting() });
      assert.deepEqual(found, [fault]);
      assert.equal(outcomeOf(found, false), 'error');
      const broken = loadRegistry(() => '{');
      assert.deepEqual(await runChecks(faulty, broken), [fault], 'it wins over a catalog fault');
    });
  }

  const failing: [string, Detector][] = [
    ['throws', { id: 'files/name-length', scope: 'file', check: () => { throw new Error('boom'); } }],
    ['throws a non-Error', { id: 'files/name-length', scope: 'once', check: () => { throw null; } }],
    ['rejects', page('html/single-main', () => Promise.reject(new Error('boom')))],
    ['asks for an unknown rule', once('files/max-pages', (ctx) => (ctx.resolved('no/such'), []))],
    ['reports another rule', once('files/max-pages', () => [finding('files/max-size', [])])],
    ['reports an unknown rule', once('files/max-pages', () => [finding('no/such', [])])],
    ['maps a range outside every span', page('html/single-main', (ctx) => [finding('html/single-main', locateComposed(ctx.composition?.spans ?? [], 0, 1e9))])],
  ];
  for (const [name, detector] of failing) {
    test(`a detector that ${name} gives exactly one kumito/internal, partial results discarded`, async (t) => {
      const found = await run(t, { files: { 'index.html': FOREIGN, 'Bad_Name.html': '<title>B</title>\n' }, detectors: [detector] });
      assert.deepEqual(found.map((d) => [d.ruleId, d.severity, d.stage, d.locations]), [['kumito/internal', 'error', 'runtime', []]]);
      assert.equal(outcomeOf(found, false), 'error');
    });
  }
});

describe('cross-page merging (SPEC-40)', () => {
  const where: Location = { file: 'src/layout.html', start: { line: 9, column: 1 }, end: { line: 9, column: 2 } };
  const base = (extra: Partial<Finding> = {}) => finding('site/orphan-page', [where], extra);
  const a = { page: 'index.html' };
  const b = { page: 'two.html' };

  const cases: [string, () => Finding[], number][] = [
    ['the same finding for two pages is one', () => [base(a), base(b)], 1],
    ['two equal findings on one page stay two', () => [base(a), base(a)], 2],
    ['two per page on two pages stay two', () => [base(a), base(a), base(b), base(b)], 2],
    ['the page with the most wins', () => [base(a), base(b), base(b), base(b)], 3],
    ['without page nothing merges', () => [base(), base()], 2],
    ['different occurrence keys stay apart', () => [base({ ...a, occurrence: '0' }), base({ ...b, occurrence: '1' })], 2],
    ['the same occurrence key merges', () => [base({ ...a, occurrence: '0' }), base({ ...b, occurrence: '0' })], 1],
    ['a different actual stays apart', () => [base({ ...a, actual: '1' }), base({ ...b, actual: '2' })], 2],
    ['a different expected stays apart', () => [base({ ...a, expected: '1' }), base({ ...b, expected: '2' })], 2],
    ['different second locations stay apart', () => [finding('site/orphan-page', [where, where], a), finding('site/orphan-page', [where], b)], 2],
  ];
  for (const [name, findings, count] of cases) {
    test(`one site-stage call: ${name}; page and occurrence are stripped`, async (t) => {
      const found = await run(t, { detectors: [once('site/orphan-page', findings)] });
      assert.equal(found.length, count);
      for (const d of found) assert.ok(!('page' in d) && !('occurrence' in d), Object.keys(d).join());
    });
  }

  test('source-stage findings are never merged', async (t) => {
    const twice: Detector = { id: 'files/name-length', scope: 'once', check: () => [finding('files/name-length', [where]), finding('files/name-length', [where])] };
    assert.equal((await run(t, { detectors: [twice] })).length, 2);
  });

  test('only composed- and site-stage rules merge: two equal source findings with different pages stay two (S1-3)', async (t) => {
    const source = once('files/name-length', () => [finding('files/name-length', [where], a), finding('files/name-length', [where], b)]);
    const found = await run(t, { detectors: [source] });
    assert.equal(found.length, 2);
    for (const d of found) assert.ok(!('page' in d), Object.keys(d).join());
  });

  // REQ-033: only the catalog stage decides; the scope of the detector does not.
  const twoPages = { 'two.html': '<title>Two</title>\n<p>y</p>\n' };
  const plainAt = (id: string) => finding(id, [where]);
  test('a page-scoped detector of a source rule never merges equal findings of two pages (REQ-033)', async (t) => {
    const found = await run(t, { files: twoPages, detectors: [page('files/name-length', () => [plainAt('files/name-length')])] });
    assert.deepEqual(found.map((d) => [d.ruleId, d.stage, d.locations]), [
      ['files/name-length', 'source', [where]],
      ['files/name-length', 'source', [where]],
    ]);
    for (const d of found) assert.ok(!('page' in d) && !('occurrence' in d), Object.keys(d).join());
  });

  test('control: the same page-scoped detector of a composed rule merges into one (REQ-033)', async (t) => {
    const found = await run(t, { files: twoPages, detectors: [page('html/id-reference', () => [plainAt('html/id-reference')])] });
    assert.deepEqual(found.map((d) => [d.ruleId, d.stage, d.locations]), [['html/id-reference', 'composed', [where]]]);
  });

  test('a composed-stage rule reported by one call for two pages is one', async (t) => {
    const composed = once('html/single-main', () => [finding('html/single-main', [where], a), finding('html/single-main', [where], b)]);
    assert.equal((await run(t, { detectors: [composed] })).length, 1);
  });

  const LAYOUT =
    '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n<main>\n<kumito-slot></kumito-slot>\n</main>\n<main></main>\n</body>\n</html>\n';
  const PAGES = { 'index.html': '<title>Home</title>\n<p>x</p>\n', 'two.html': '<title>Two</title>\n<p>y</p>\n' };

  // S1-7: the surplus <main> of the shared layout has equal locations on both pages.
  test('per-page requirements stay per page, one shared layout occurrence is one', async (t) => {
    const singleMain = page('html/single-main', (ctx) => {
      const [first, ...rest] = composedMatches(ctx, /<main>/g);
      return rest.map((extra) => finding('html/single-main', [...extra, ...(first ?? [])], { actual: '2', expected: '= 1', occurrence: ctx.composed?.page }));
    });
    const headingH1 = page('html/heading-h1', (ctx) => [
      finding('html/heading-h1', composedMatches(ctx, /<main>/g)[0] ?? [], { actual: '0', expected: '= 1', occurrence: ctx.composed?.page }),
    ]);
    const element = page('html/no-wrapper-soup', (ctx) => composedMatches(ctx, /<body>/g).map((l) => finding('html/no-wrapper-soup', l)));
    const found = await run(t, { files: { 'layout.html': LAYOUT, ...PAGES }, detectors: [singleMain, headingH1, element] });
    for (const id of ['html/single-main', 'html/heading-h1']) {
      const reports = ofRule(found, id);
      assert.equal(reports.length, 2, id);
      assert.deepEqual(reports[0]?.locations, reports[1]?.locations);
    }
    assert.deepEqual(ofRule(found, 'html/no-wrapper-soup').map((d) => d.locations), [[at('layout.html', LAYOUT, '<body>')]]);
  });

  // A composed-stage rule: results of a source rule never merge (REQ-033).
  const brokenHref = page('html/id-reference', (ctx) => composedMatches(ctx, /href="#"/g).map((l) => finding('html/id-reference', l)));
  const NAV = '<nav>\n<a href="#">Top</a>\n</nav>\n';
  const INCLUDE = '<kumito-include src="nav">';

  test('a part included by the layout merges across pages; two includes of it do not merge', async (t) => {
    const layout = LAYOUT.replace('<main></main>', `${INCLUDE}</kumito-include>\n${INCLUDE}</kumito-include>`);
    const found = await run(t, { files: { 'layout.html': layout, '_parts/nav.html': NAV, ...PAGES }, detectors: [brokenHref] });
    const href = at('_parts/nav.html', NAV, 'href="#"');
    assert.deepEqual(found.map((d) => d.locations), [[href, at('layout.html', layout, INCLUDE, 0)], [href, at('layout.html', layout, INCLUDE, 1)]]);
  });

  test('a part included by each page is a different occurrence per page', async (t) => {
    const source = `<title>T</title>\n${INCLUDE}</kumito-include>\n`;
    const found = await run(t, { files: { '_parts/nav.html': NAV, 'index.html': source, 'two.html': source }, detectors: [brokenHref] });
    assert.deepEqual(found.map((d) => d.locations[1]?.file), ['src/index.html', 'src/two.html']);
  });

  const uniqueId = page('html/unique-id', (ctx) => {
    const all = composedMatches(ctx, /id="x"/g).map((l) => l[0] as Location);
    return all.slice(1).map((it) => finding('html/unique-id', [it, all[0] as Location, ...all.filter((o) => o !== it && o !== all[0])]));
  });

  for (const file of ['index.html', 'layout.html']) {
    test(`the same id three times in ${file}: two diagnostics of three ordered locations (TEST-52)`, async (t) => {
      const ids = '<p id="x">1</p>\n<p id="x">2</p>\n<p id="x">3</p>\n';
      const source = file === 'layout.html' ? LAYOUT.replace('<main></main>\n', ids) : `<title>Home</title>\n${ids}`;
      const files = file === 'layout.html' ? { ...PAGES, [file]: source } : { [file]: source };
      const found = await run(t, { files, detectors: [uniqueId] });
      const id = (n: number) => at(file, source, 'id="x"', n);
      assert.deepEqual(found.map((d) => d.locations), [[id(1), id(0), id(2)], [id(2), id(0), id(1)]]);
    });
  }
});

describe('composed positions map back to the source (SPEC-28, REQ-019)', () => {
  test('through an include chain, innermost call first', async (t) => {
    const deep = '<a href="#">Top</a>\n';
    const nav = '<nav>\n<kumito-include src="deep"></kumito-include>\n</nav>\n';
    const index = '<title>Home</title>\n<kumito-include src="nav"></kumito-include>\n';
    const root = project(t, { '_parts/deep.html': deep, '_parts/nav.html': nav, 'index.html': index });
    const found = await runAt(root, [
      page('html/no-empty-href', (ctx) => composedMatches(ctx, /href="#"/g).map((l) => finding('html/no-empty-href', l))),
    ]);
    assert.deepEqual(found.map((d) => d.locations), [[
      at('_parts/deep.html', deep, 'href="#"'),
      at('_parts/nav.html', nav, '<kumito-include src="deep">'),
      at('index.html', index, '<kumito-include src="nav">'),
    ]]);
  });

  const origin = (file: string, includeChain: string[] = []) => ({ file, start: { line: 1, column: 1 }, end: { line: 1, column: 2 }, includeChain });
  const spans: OriginSpan[] = [
    { kind: 'element', start: 0, end: 20, origin: origin('element') },
    { kind: 'attribute', start: 3, end: 10, origin: origin('attribute') },
    { kind: 'text', start: 20, end: 25, origin: origin('text', ['["outer",2,1,2,5]', '["inner",3,1,3,5]']) },
  ];
  const files = (start: number, end: number) => locateComposed(spans, start, end).map((l) => l.file);

  test('the narrowest containing span wins, boundaries included', () => {
    assert.deepEqual(files(3, 10), ['attribute']);
    assert.deepEqual(files(3, 11), ['element']);
    assert.deepEqual(files(0, 20), ['element']);
    assert.deepEqual(files(20, 25), ['text', 'inner', 'outer']);
  });

  // detector.ts locateComposed: a serialized range may run through closing tags, which have no span.
  test('a range running through closing tags is located where it begins when file and include chain agree', () => {
    const list: OriginSpan[] = [
      { kind: 'element', start: 0, end: 3, origin: origin('a') },
      { kind: 'text', start: 3, end: 5, origin: origin('a') },
      { kind: 'element', start: 9, end: 12, origin: origin('a') },
    ];
    assert.deepEqual(locateComposed(list, 0, 9).map((l) => l.file), ['a']);
    // S1-5: what follows the range plays no role, so no span has to start at its end.
    assert.deepEqual(locateComposed(list, 0, 8).map((l) => l.file), ['a']);
    assert.deepEqual(locateComposed(list, 0, 100).map((l) => l.file), ['a']);
    assert.throws(() => locateComposed(list, 6, 9), 'no span covers the start');
    const at_ = (index: number, o: ReturnType<typeof origin>) => list.map((s, i) => (i === index ? { ...s, origin: o } : s));
    for (const [index, end] of [[1, 9], [2, 10]] as const) {
      assert.throws(() => locateComposed(at_(index, origin('b')), 0, end), `covered span ${index} of another file`);
      assert.throws(() => locateComposed(at_(index, origin('a', ['["p",2,1,2,5]'])), 0, end), `covered span ${index} of another include chain`);
    }
    assert.deepEqual(locateComposed(at_(2, origin('b')), 0, 9).map((l) => l.file), ['a'], 'the span after the range is of another file');
  });

  test('a range no span contains throws instead of guessing', () => {
    assert.deepEqual(files(0, 1), ['element'], 'control: a contained range does not throw');
    for (const [start, end] of [[19, 21], [25, 26], [30, 31]] as const) assert.throws(() => locateComposed(spans, start, end));
    assert.throws(() => locateComposed([], 0, 0));
  });

  // S1-5: a real composition, where closing tags of the page and the layout have no span.
  const layoutWith = (afterSlot: string) =>
    `<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n<kumito-slot></kumito-slot>${afterSlot}</body>\n</html>\n`;
  const paragraphs = (pattern: RegExp) =>
    page('html/single-main', (ctx) => composedMatches(ctx, pattern).map((l) => finding('html/single-main', l)));

  for (const [where, afterSlot] of [['the slot is last in body', ''], ['layout markup follows the slot', '\n<footer>f</footer>\n']] as const) {
    for (const [name, index] of [
      ['ends in </p>', '<title>Home</title>\n<p>x</p>'],
      ['ends in </p> and a newline', '<title>Home</title>\n<p>x</p>\n'],
    ] as const) {
      test(`the full range of the last paragraph maps to the page that ${name}; ${where} (S1-5)`, async (t) => {
        const files = { 'layout.html': layoutWith(afterSlot), 'index.html': index };
        const opening = await run(t, { files, detectors: [paragraphs(/<p>/g)] });
        assert.deepEqual(opening.map((d) => d.locations.map((l) => [l.file, l.start])), [[['src/index.html', { line: 2, column: 1 }]]], 'control');
        const whole = await run(t, { files, detectors: [paragraphs(/<p>x<\/p>/g)] });
        assert.deepEqual(whole.map((d) => [d.ruleId, d.locations]), [['html/single-main', opening[0]?.locations]]);
      });
    }
  }

  test('the full range of the last paragraph of an included part keeps the include chain (S1-5)', async (t) => {
    const files = {
      'layout.html': layoutWith(''),
      '_parts/last.html': '<p>x</p>',
      'index.html': '<title>Home</title>\n<kumito-include src="last"></kumito-include>',
    };
    const opening = await run(t, { files, detectors: [paragraphs(/<p>/g)] });
    assert.deepEqual(opening[0]?.locations.map((l) => l.file), ['src/_parts/last.html', 'src/index.html'], 'control');
    const whole = await run(t, { files, detectors: [paragraphs(/<p>x<\/p>/g)] });
    assert.deepEqual(whole.map((d) => d.locations), [opening[0]?.locations]);
  });

  test('a range from the page into markup of the layout is still not guessed (S1-5)', async (t) => {
    const files = { 'layout.html': layoutWith('<footer>f</footer>'), 'index.html': '<title>Home</title>\n<p>x</p>' };
    const found = await run(t, { files, detectors: [paragraphs(/<p>x<\/p><footer>/g)] });
    assert.deepEqual(found.map((d) => d.ruleId), ['kumito/internal']);
  });
});

describe('the part line acts, the include line does not (TEST-52)', () => {
  test('only the comment on the primary position takes effect', async (t) => {
    const part = '<!-- kumito-disable-next-line html/single-main -- the legacy part keeps its main -->\n<main></main>\n';
    const index = '<title>Home</title>\n<!-- kumito-disable-next-line html/single-main -- the legacy include stays -->\n<kumito-include src="extra"></kumito-include>\n';
    const found = await run(t, {
      files: { '_parts/extra.html': part, 'index.html': index },
      detectors: [page('html/single-main', (ctx) => composedMatches(ctx, /<main\b/g).slice(1).map((l) => finding('html/single-main', l)))],
    });
    assert.deepEqual(found.map((d) => [d.ruleId, d.severity, d.locations[0]?.file]), [
      ['html/single-main', 'pending-approval', 'src/_parts/extra.html'],
      ['site/disable-unused', 'error', 'src/index.html'],
    ]);
  });
});

describe('the output form', () => {
  test('diagnostic JSON is indented with 2 spaces', async (t) => {
    const found = await run(t, { files: { 'index.html': FOREIGN }, detectors: [wholeFiles('files/name-length', 'file', extension('css'))] });
    const json = renderJson('check', '0.0.0', outcomeOf(found, false), found);
    assert.equal(json, `${JSON.stringify(JSON.parse(json), null, 2)}\n`);
    assert.ok(json.includes('\n  "diagnostics": [\n    {\n      "ruleId": '), json);
    assert.equal((JSON.parse(json) as { diagnostics: unknown[] }).diagnostics.length, 2);
  });

  test('no fix of a foundation rule mentions off or disable; messages are one English sentence or more', async (t) => {
    const root = project(
      t,
      {
        'index.html':
          '<title>Home</title>\n<!-- htmlhint -->\n<!-- kumito-disable -->\n<!-- kumito-disable-next-line html/no-empty-href -- x -->\n<p>x</p>\n<!-- kumito-disable-next-line html/no-empty-href -- y -->\n<p>y</p>\n',
      },
      {
        rules: { 'site/disable-limit': { perFile: 0, perSite: 0 } },
        approvals: [{ file: 'src/gone.html', rule: 'css/no-important', reason: 'r', hash: `sha256:${'0'.repeat(64)}` }],
      },
    );
    const found = await runAt(root);
    assert.deepEqual([...new Set(found.map((d) => d.ruleId))].sort(), [
      'core/approval-orphan', 'core/disable-comment', 'core/foreign-directive',
      'site/disable-limit', 'site/disable-reason-length', 'site/disable-unused',
    ]);
    for (const d of found) {
      assert.match(d.message, /[A-Za-z]{2}/);
      assert.ok(d.fix === null || !/\boff\b|disabl/i.test(d.fix), `${d.ruleId}: ${d.fix}`);
    }
  });
});
