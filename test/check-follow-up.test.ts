/*
 * TEST-49 (SPEC-65; REQ-025, with the plan's correction, S1-9, S2-1, S3-2): what is still
 * checked after broken input. The detectors are test-only and report every file or page
 * that reaches them, so an exclusion that is missing or too wide shows.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { parseFragment, type ParserError } from 'parse5';
import type { Detector } from '../src/check/detector.ts';
import { runChecks } from '../src/check/index.ts';
import type { SourceFile } from '../src/types.ts';
import {
  RULES, cssSyntax, extension, finding, idsIn, jsSyntax, ofRule, run, table, textDetector, utf8, wholeFileAt,
  wholeFiles, composedMatches, textLocation, HTML_KINDS, inputOf, project, registryOf, type Files,
} from './helpers/check.ts';
import { FIXTURES } from './helpers/layout.ts';

const BOM = '\ufeff';
const INVALID = new Uint8Array([0x3c, 0xff, 0x3e, 0x0a]);
const PAGE = '<title>P</title>\n<p>x</p>\n';

/** Records, without reporting, what a once detector at the site stage sees. */
function probe(seen: { broken?: string[]; pages?: string[]; compositions?: string[] }): Detector {
  return {
    id: 'site/orphan-page',
    scope: 'once',
    check(ctx) {
      seen.broken = [...ctx.broken].sort();
      seen.pages = ctx.pages.map((p) => p.page).sort();
      seen.compositions = ctx.compositions.map((c) => c.page.page).sort();
      return [];
    },
  };
}

/** A page detector that records the pages it is called for. */
function pageCalls(calls: string[]): Detector {
  return { id: 'html/single-main', scope: 'page', check: (ctx) => (calls.push(ctx.composed?.page ?? ''), []) };
}

const CONTENT_RULES = [
  'files/content-type', 'files/final-newline', 'files/indent', 'files/line-ending', 'files/max-line-length',
  'files/max-lines', 'files/no-minified', 'files/svg-safe', 'files/trailing-whitespace',
];
const KEPT_RULES = ['files/allowed-ext', 'files/asset-location', 'files/max-size', 'files/name-length'];

test('the nine content-reading files rules are those the catalog says decode as UTF-8', () => {
  const named = RULES.filter((r) => r.category === 'files' && /decodes? as UTF-8/.test(JSON.stringify(r.spec))).map((r) => r.id);
  assert.deepEqual(named.sort(), CONTENT_RULES);
});

describe('files/utf8 files (SPEC-65 (1))', () => {
  const files: Files = {
    'bad.css': INVALID,
    'bom.js': `${BOM}console.log(1);\n`,
    'bad.js': INVALID,
    'bom.svg': `${BOM}<svg xmlns="http://www.w3.org/2000/svg"/>\n`,
    'bad.svg': INVALID,
    'bad.html': INVALID,
    'user.html': '<title>U</title>\n<kumito-include src="broken"></kumito-include>\n',
    '_parts/broken.html': INVALID,
  };
  const config = { preset: 'strict', globalCss: ['global.css', 'bad.css'], globalJs: ['bom.js', 'bad.js'] };
  const broken = ['_parts/broken.html', 'bad.css', 'bad.html', 'bad.js', 'bom.js', 'bom.svg', 'bad.svg'].sort();

  for (const scope of ['file', 'once'] as const) {
    test(`only name, placement and size rules remain (${scope} scope); valid files are processed`, async (t) => {
      const seen: { broken?: string[]; pages?: string[] } = {};
      const found = await run(t, {
        files,
        config,
        detectors: [
          ...[...CONTENT_RULES, ...KEPT_RULES, 'css/no-important', 'a11y/focus-visible', 'js/no-console', 'js/max-bytes', 'html/no-empty-href', 'site/todo-marker'].map((id) => wholeFiles(id, scope)),
          probe(seen),
        ],
      });
      for (const path of broken) {
        const bom = path === 'bom.js' ? ['js/max-bytes'] : [];
        assert.deepEqual(idsIn(found, `src/${path}`), [...KEPT_RULES, ...bom].sort(), path);
      }
      for (const path of ['index.html', 'layout.html', 'global.css']) {
        assert.equal(idsIn(found, `src/${path}`).length, CONTENT_RULES.length + KEPT_RULES.length + 6, path);
      }
      assert.deepEqual(seen.broken, broken);
      assert.deepEqual(seen.pages, ['index.html']);
    });
  }

  test('invalid CSS gives files/utf8 only, and files/empty sees the real size', async (t) => {
    const empty: Detector = {
      id: 'files/empty',
      scope: 'once',
      check: (ctx) => ctx.site.files.filter((f) => f.bytes.length === 0).map((f) => finding('files/empty', [wholeFileAt(ctx, f.path)])),
    };
    const found = await run(t, {
      files: { 'bad.css': INVALID, 'zero.css': '' },
      config: { globalCss: ['global.css', 'bad.css', 'zero.css'] },
      detectors: [utf8(), empty, wholeFiles('css/no-important', 'file', extension('css'))],
    });
    assert.deepEqual(idsIn(found, 'src/bad.css'), ['files/utf8']);
    assert.deepEqual(idsIn(found, 'src/zero.css'), ['css/no-important', 'files/empty']);
  });

  test('kinds that are never decoded are not excluded', async (t) => {
    const found = await run(t, { files: { 'a.txt': INVALID, 'a.png': INVALID }, detectors: [utf8(), wholeFiles('site/todo-marker', 'file', extension('txt', 'png'))], config: { preset: 'strict' } });
    assert.deepEqual(table(found), ['site/todo-marker @ src/a.png', 'site/todo-marker @ src/a.txt']);
  });

  for (const [name, files, config, id] of [
    ['a BOM inner layout with a body tag', { 'docs/layout.html': `${BOM}<div><kumito-slot></kumito-slot></div>\n<body></body>\n`, 'docs/a.html': PAGE }, {}, 'core/inner-layout-document'],
    ['a BOM root layout without html', { 'layout.html': `${BOM}<div><kumito-slot></kumito-slot></div>\n` }, {}, 'core/outer-layout-document'],
  ] as const) {
    for (const detectors of [[utf8()], []]) {
      test(`${name}: the content-reading upstream ${id} is excluded (S1-9, files/utf8 ${detectors.length === 0 ? 'pending' : 'present'})`, async (t) => {
        const found = await run(t, { files, config, detectors });
        assert.equal(ofRule(found, id).length, 0);
        assert.equal(ofRule(found, 'files/utf8').length, detectors.length);
      });
    }
  }

  test('name and placement findings that read no content stay', async (t) => {
    const found = await run(t, { files: { 'Bad_Name.html': INVALID, 'app.js': `${BOM}a();\n` }, detectors: [utf8()] });
    assert.deepEqual(idsIn(found, 'src/Bad_Name.html'), ['files/name-chars', 'files/utf8']);
    assert.deepEqual(idsIn(found, 'src/app.js'), ['files/utf8', 'js/entry-policy']);
  });
});

describe('js/entry-policy stays on a files/utf8 script: only name and configuration decide it (S1-2)', () => {
  const stray = { 'stray.js': new Uint8Array([0xff, 0x0a]) };

  test('alone while the files/utf8 detector is pending', async (t) => {
    const found = await run(t, { files: stray, detectors: [textDetector('js/no-console', /./g, ['js'])] });
    assert.deepEqual(table(found), ['js/entry-policy @ src/stray.js']);
  });

  test('next to files/utf8 when it is registered', async (t) => {
    const found = await run(t, { files: stray, detectors: [utf8(), wholeFiles('js/no-console', 'once', extension('js'))] });
    assert.deepEqual(table(found), ['files/utf8 @ src/stray.js', 'js/entry-policy @ src/stray.js']);
  });
});

describe('css/syntax and js/syntax (SPEC-65 (2))', () => {
  test('a broken CSS file gets no other css rule, its a11y ones included; other categories still read it', async (t) => {
    const seen: { broken?: string[] } = {};
    const found = await run(t, {
      files: { 'site.css': '.a { color: red !important;' },
      config: { preset: 'strict', globalCss: ['global.css', 'site.css'] },
      detectors: [
        cssSyntax(),
        textDetector('css/no-important', /!important/g, ['css']),
        wholeFiles('a11y/focus-visible', 'once', extension('css')),
        wholeFiles('css/unused-class', 'file', extension('css')),
        textDetector('files/final-newline', /[^\n]$/g, ['css']),
        textDetector('site/todo-marker', /red/g, ['css']),
        probe(seen),
      ],
    });
    assert.deepEqual(idsIn(found, 'src/site.css'), ['css/syntax', 'files/final-newline', 'site/todo-marker']);
    assert.deepEqual(idsIn(found, 'src/global.css'), ['a11y/focus-visible', 'css/unused-class']);
    assert.deepEqual(seen.broken, ['site.css']);
  });

  const jsRules = (): Detector[] => [
    jsSyntax(),
    textDetector('js/no-dynamic-code', /eval\(/g, ['js']),
    textDetector('js/no-import', /^(?:import|export)\b(?!\()/gm, ['js']),
    wholeFiles('js/max-bytes', 'file', extension('js')),
    wholeFiles('js/no-console', 'once', extension('js')),
  ];

  for (const scope of ['file', 'once'] as const) {
    test(`a JS syntax error stops only the js rules; files/final-newline still reads the text (${scope} scope)`, async (t) => {
      const newline: Detector = {
        id: 'files/final-newline',
        scope,
        check(ctx) {
          const targets: SourceFile[] = scope === 'file' ? [ctx.file as SourceFile] : ctx.site.files;
          return targets.filter((f) => f.path === 'app.js' && !f.text?.endsWith('\n') && f.text !== null).map((f) => finding('files/final-newline', [wholeFileAt(ctx, f.path)]));
        },
      };
      const found = await run(t, { files: { 'app.js': 'eval(x);\na +;' }, config: { globalJs: ['app.js'] }, detectors: [...jsRules(), newline] });
      assert.deepEqual(table(found), ['files/final-newline @ src/app.js', 'js/syntax @ src/app.js']);
    });
  }

  test('the syntax gate runs once per file: `a +;` yields one js/syntax (S3-2)', async (t) => {
    const calls: string[] = [];
    const found = await run(t, { files: { 'app.js': 'a +;' }, config: { globalJs: ['app.js'] }, detectors: [jsSyntax(calls)] });
    assert.deepEqual(table(found), ['js/syntax @ src/app.js']);
    assert.deepEqual(calls, ['app.js']);
  });

  test('a broken .js outside the entry points keeps js/entry-policy', async (t) => {
    const found = await run(t, { files: { 'app.js': 'a +;\n' }, detectors: jsRules() });
    assert.deepEqual(table(found), ['js/entry-policy @ src/app.js', 'js/syntax @ src/app.js']);
  });

  for (const source of ['export default eval("x");\n', 'import a from "./b.js";\neval(a);\n', 'export * from "./b.js";\n']) {
    test(`a module with import or export gets only js/no-import: ${source.trim()} (S2-1)`, async (t) => {
      const seen: { broken?: string[] } = {};
      const found = await run(t, { files: { 'app.js': source }, config: { globalJs: ['app.js'] }, detectors: [...jsRules(), probe(seen)] });
      assert.deepEqual(table(found), ['js/no-import @ src/app.js']);
      const pending = await run(t, {
        files: { 'app.js': source },
        config: { globalJs: ['app.js'] },
        detectors: jsRules().slice(1),
      });
      assert.deepEqual(table(pending), ['js/no-import @ src/app.js'], 'also while js/syntax is pending');
    });
  }

  test('other categories and js/entry-policy still apply to such a module', async (t) => {
    const found = await run(t, { files: { 'app.js': 'export const a = 1;\n' }, detectors: [...jsRules(), wholeFiles('site/todo-marker', 'file', extension('js'))], config: { preset: 'strict' } });
    assert.deepEqual(idsIn(found, 'src/app.js'), ['js/entry-policy', 'js/no-import', 'site/todo-marker']);
  });

  test('module-only code without import or export is js/syntax; a script with import() gets every js rule', async (t) => {
    const found = await run(t, {
      files: { 'await.js': 'await eval("x");\n', 'script.js': 'import("./a.js");\neval("x");\n' },
      config: { globalJs: ['await.js', 'script.js'] },
      detectors: jsRules(),
    });
    assert.deepEqual(idsIn(found, 'src/await.js'), ['js/syntax']);
    assert.deepEqual(idsIn(found, 'src/script.js'), ['js/max-bytes', 'js/no-console', 'js/no-dynamic-code']);
  });

  test('HTML that needed repair is still checked (SPEC-65 (3))', async (t) => {
    const found = await run(t, {
      files: { 'index.html': '<title>Home</title>\n<p><div></p></div>\n<a href="#">x\n' },
      detectors: [textDetector('html/no-empty-href', /href="#"/g, HTML_KINDS), pageCalls([])],
    });
    assert.equal(ofRule(found, 'html/no-empty-href').length, 1);
  });

  test('a parse5 error is html/parse-error and composed rules see the repaired tree (SPEC-65 (3))', async (t) => {
    const parseError: Detector = {
      id: 'html/parse-error',
      scope: 'file',
      check(ctx) {
        const file = ctx.file as SourceFile;
        if (file.kind !== 'page' || file.text === null) return [];
        const errors: ParserError[] = [];
        parseFragment(file.text, { scriptingEnabled: false, onParseError: (e) => errors.push(e) });
        return errors.map((e) => finding('html/parse-error', [textLocation(ctx, file, e.startOffset, e.endOffset)], { actual: e.code }));
      },
    };
    // The source has a raw `<` and no `</span>`; only the repaired tree has `&lt;` and `</span>`.
    const repaired: Detector = {
      id: 'html/single-main',
      scope: 'page',
      check: (ctx) => composedMatches(ctx, /<span>1 &lt; 2<\/span><\/div>/g).map((locations) => finding('html/single-main', locations)),
    };
    const found = await run(t, {
      files: { 'index.html': '<title>Home</title>\n<div><span>1 < 2</div>\n' },
      detectors: [parseError, repaired],
    });
    assert.deepEqual(table(found), ['html/parse-error @ src/index.html', 'html/single-main @ src/index.html']);
    const [error] = ofRule(found, 'html/parse-error');
    assert.equal(error?.stage, 'source');
    assert.equal(error?.actual, 'invalid-first-character-of-tag-name');
    assert.deepEqual(error?.locations[0]?.start, { line: 2, column: 15 });
    assert.equal(ofRule(found, 'html/single-main')[0]?.stage, 'composed');
  });
});

describe('a comment left open at the end of HTML is checked as repaired (SPEC-65 (3))', () => {
  const HEAD = '<title>Home</title>\n<a href="#">x</a>\n';
  const ROOT_LAYOUT = readFileSync(join(FIXTURES, 'check-base', 'src', 'layout.html'), 'utf8');
  const emptyHref = () => textDetector('html/no-empty-href', /href="#"/g, HTML_KINDS);
  const brief = (found: Awaited<ReturnType<typeof run>>) =>
    found.map((d) => [d.ruleId, d.actual, d.locations[0]?.file, d.locations[0]?.start, d.locations[0]?.end]);

  for (const [name, tail, directive, end] of [
    ['at the last character', '<!-- htmlhint', 'htmlhint', { line: 3, column: 14 }],
    ['before a final LF', '<!-- htmlhint\n', 'htmlhint', { line: 4, column: 1 }],
    ['before a final CRLF', '<!-- htmlhint\r\n', 'htmlhint', { line: 4, column: 1 }],
    ['ending in dashes', '<!-- jslint --', 'jslint', { line: 3, column: 15 }],
    ['over two lines, with an astral character', '<!-- eslint-disable\n😀', 'eslint-disable', { line: 4, column: 2 }],
  ] as const) {
    test(`a directive in a comment left open ${name}`, async (t) => {
      const found = await run(t, { files: { 'index.html': HEAD + tail }, detectors: [emptyHref()] });
      assert.deepEqual(table(found), ['core/foreign-directive @ src/index.html', 'html/no-empty-href @ src/index.html']);
      assert.deepEqual(brief(ofRule(found, 'core/foreign-directive')), [
        ['core/foreign-directive', directive, 'src/index.html', { line: 3, column: 1 }, end],
      ]);
    });
  }

  for (const [name, path, content] of [
    ['the root layout (document context)', 'layout.html', `${ROOT_LAYOUT}<!-- htmlhint`],
    ['an unused part (fragment context)', '_parts/open.html', '<p>x</p>\n<!-- htmlhint'],
  ] as const) {
    test(`a directive in a comment left open in ${name}`, async (t) => {
      const found = await run(t, { files: { [path]: content } });
      assert.deepEqual(found.map((d) => [d.ruleId, d.actual, d.locations[0]?.file]), [['core/foreign-directive', 'htmlhint', `src/${path}`]]);
    });
  }

  for (const tail of ['<!--', '<!-- ', '<!-- a note', '<!-- a note -', '<!-- a note --']) {
    test(`${JSON.stringify(tail)} with no directive reports only the other rules`, async (t) => {
      const found = await run(t, { files: { 'index.html': HEAD + tail }, detectors: [emptyHref()] });
      assert.deepEqual(table(found), ['html/no-empty-href @ src/index.html']);
    });
  }

  // catalog core/disable-comment (1): without `-->` a candidate is invalid and suppresses nothing.
  for (const tail of ['<!-- kumito-disable', '<!-- kumito-disable-next-line html/no-empty-href -- reason']) {
    test(`${JSON.stringify(tail)} is one core/disable-comment`, async (t) => {
      const found = await run(t, { files: { 'index.html': HEAD + tail }, detectors: [emptyHref()] });
      assert.deepEqual(table(found), ['core/disable-comment @ src/index.html', 'html/no-empty-href @ src/index.html']);
      assert.equal(ofRule(found, 'html/no-empty-href')[0]?.severity, 'error');
    });
  }
});

describe('a page that cannot be composed correctly (SPEC-65 (4), TEST-49)', () => {
  const LAYOUT = '<!doctype html>\n<html lang="en">\n<head>\n<title>%s</title>\n</head>\n<body>\n<kumito-slot></kumito-slot>\n</body>\n</html>\n';
  const slot = '<kumito-slot></kumito-slot>';
  const include = (src: string) => `<kumito-include src="${src}"></kumito-include>\n`;

  const cases: [string, Files, string[]][] = [
    ['core/no-outer-layout', { 'layout.html': null }, []],
    ['core/outer-layout-document', { 'layout.html': `<title>%s</title>\n<div>${slot}</div>\n` }, []],
    ['core/slot-count', { 'layout.html': LAYOUT.replace(slot, `${slot}${slot}`) }, []],
    ['core/title-template', { 'layout.html': LAYOUT.replace('%s', 'Site') }, []],
    ['core/include-syntax', { 'a.html': `${PAGE}<kumito-include></kumito-include>\n` }, ['index.html']],
    ['core/include-syntax', { 'a.html': PAGE + include('n'), '_parts/n.html': '<kumito-include></kumito-include>\n' }, ['index.html']],
    ['core/include-missing', { 'a.html': PAGE + include('nope') }, ['index.html']],
    ['core/include-cycle', { 'a.html': PAGE + include('c'), '_parts/c.html': include('c') }, ['index.html']],
    ['core/page-document', { 'a.html': `${PAGE}<body>\n` }, ['index.html']],
    ['core/missing-title', { 'a.html': '<p>x</p>\n' }, ['index.html']],
    ['core/duplicate-title', { 'a.html': `${PAGE}<title>Again</title>\n` }, ['index.html']],
    ['core/head-position', { 'a.html': `${PAGE}<meta charset="utf-8">\n` }, ['a.html', 'index.html']],
  ];
  for (const [id, files, composed] of cases) {
    test(`${id} (${Object.keys(files).join(', ')}): composed rules see only ${composed.join(', ') || 'no page'}`, async (t) => {
      const calls: string[] = [];
      const seen: { pages?: string[]; compositions?: string[] } = {};
      const found = await run(t, { files, detectors: [pageCalls(calls), probe(seen)] });
      assert.ok(ofRule(found, id).length > 0, `${id} must be reported: ${table(found).join()}`);
      assert.deepEqual(calls.sort(), composed);
      assert.deepEqual(seen.pages, composed);
      assert.deepEqual(seen.compositions, composed);
    });
  }

  test('the blocked page is excluded from site rules but still exists (site/orphan-page)', async (t) => {
    const orphan: Detector = {
      id: 'site/orphan-page',
      scope: 'once',
      check: (ctx) =>
        ctx.site.files
          .filter((f) => f.kind === 'page' && f.path !== 'index.html' && !ctx.pages.some((p) => p.html.includes(`href="${f.url}"`)))
          .map((f) => finding('site/orphan-page', [wholeFileAt(ctx, f.path)])),
    };
    const found = await run(t, {
      files: {
        'index.html': '<title>Home</title>\n<a href="/a/">a</a>\n',
        'a.html': `<title>A</title>\n<a href="/b/">b</a>\n${include('nope')}`,
        'b.html': PAGE,
      },
      detectors: [orphan],
    });
    assert.deepEqual(table(ofRule(found, 'site/orphan-page')), ['site/orphan-page @ src/b.html']);
  });

  test('a nested srcDir: paths are compared srcDir-relative', async (t) => {
    const calls: string[] = [];
    const seen: { broken?: string[]; pages?: string[] } = {};
    const found = await run(t, {
      files: { 'a.html': PAGE + include('nope'), 'app.js': 'a +;\n' },
      config: { srcDir: 'web/src', globalJs: ['app.js'] },
      detectors: [pageCalls(calls), probe(seen), jsSyntax(), wholeFiles('js/max-bytes', 'file', extension('js'))],
    });
    assert.deepEqual(calls, ['index.html']);
    assert.deepEqual(seen.pages, ['index.html']);
    assert.deepEqual(seen.broken, ['app.js']);
    assert.deepEqual(idsIn(found, 'web/src/app.js'), ['js/syntax']);
  });
});

describe('files/junk (SPEC-65 (5))', () => {
  const junk: Detector = {
    id: 'files/junk',
    scope: 'file',
    check: (ctx, options) =>
      ctx.file?.path.endsWith('.bak') && !(options.allow as string[]).includes(ctx.file.path)
        ? [finding('files/junk', [wholeFileAt(ctx, ctx.file.path)])]
        : [],
  };
  const others = [wholeFiles('files/name-length', 'once', extension('bak')), wholeFiles('files/max-size', 'file', extension('bak'))];

  const KEPT = ['files/max-size', 'files/name-chars', 'files/name-length'];
  for (const [name, rules, expected] of [
    ['reported', {}, ['files/junk']],
    ['allowed', { 'files/junk': { allow: ['x.bak'] } }, KEPT],
    ['off', { 'files/junk': 'off' }, KEPT],
  ] as const) {
    test(`a junk file that is ${name}, upstream findings included`, async (t) => {
      const input = await inputOf(project(t, { 'x.bak': 'x', 'control.txt': 'x' }, { rules }));
      // The resolver does not name-check junk files, so the upstream finding is injected.
      const upstream = ['src/x.bak', 'src/control.txt'].map((file) =>
        finding('files/name-chars', [{ file, start: { line: 1, column: 1 }, end: { line: 1, column: 1 } }]),
      );
      const found = await runChecks(
        { ...input, siteDiagnostics: [...input.siteDiagnostics, ...upstream] },
        { registry: registryOf([junk, ...others]) },
      );
      assert.deepEqual(idsIn(found, 'src/x.bak'), expected);
      assert.deepEqual(idsIn(found, 'src/control.txt'), ['files/name-chars']);
    });
  }
});
