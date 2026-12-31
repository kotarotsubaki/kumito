/*
 * TEST-27, TEST-33 (SPEC-33, SPEC-43 to SPEC-45; REQ-008, REQ-020 to REQ-024, with S1-6,
 * S1-8, S3-1 and the previous findings C1-1, C1-2): comments, disables and approvals.
 * REQ-029, REQ-030 (owner decision C2-1, C2-2): comment text is what parse5 reports, for
 * repaired and malformed comments too; with the plan-review findings S1-5 and S1-6.
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import postcss from 'postcss';
import { scanComments } from '../src/check/comments.ts';
import type { Detector } from '../src/check/detector.ts';
import { approvalHash } from '../src/check/disable.ts';
import { runChecks } from '../src/check/index.ts';
import { outcomeOf } from '../src/config/diagnostics.ts';
import { positionsOf } from '../src/config/position.ts';
import type { Approval, Diagnostic, SourceFile, SourceKind } from '../src/types.ts';
import {
  RULES, finding, inputOf, jsSyntax, ofRule, project, registryOf, run, runAt, table, textDetector, textLocation,
  HTML_KINDS, type Files,
} from './helpers/check.ts';
import { at } from './helpers/compose.ts';
import { REPO, type Context } from './helpers/layout.ts';

const emptyHref = textDetector('html/no-empty-href', /href="#"/g, HTML_KINDS);
const buttonType = textDetector('html/button-type', /<button(?![^>]*\btype=)/g, HTML_KINDS);
const imgLoading: Detector = {
  id: 'html/img-loading',
  scope: 'file',
  check(ctx) {
    const file = ctx.file as SourceFile;
    if (!HTML_KINDS.includes(file.kind) || file.text === null) return [];
    return [...file.text.matchAll(/<img\b[^>]*>/g)]
      .slice(1)
      .filter((m) => !m[0].includes('loading='))
      .map((m) => finding('html/img-loading', [textLocation(ctx, file, m.index, m.index + m[0].length)]));
  },
};
const important = textDetector('css/no-important', /!important/g, ['css']);
const noConsole = textDetector('js/no-console', /\bconsole\./g, ['js']);
const DETECTORS = [emptyHref, buttonType, imgLoading, important, noConsole];

const REASON = 'legacy anchor kept for print';
const COMMENT = `<!-- kumito-disable-next-line html/no-empty-href -- ${REASON} -->`;
const TARGET = '<a href="#">Top</a>';
/** From the catalog examples of core/approval-orphan: independent of the implementation. */
const HASH = 'sha256:7c5948b4334ab8d9eb660b79667e8eed6f2ab73024294d47d815022d816d5ee5';
const index = (...lines: string[]) => `<title>Home</title>\n${lines.join('\n')}\n`;
const at1 = (path: string, line: number) => ({ file: `src/${path}`, start: { line, column: 1 }, end: { line, column: 2 } });

/** Pastes the approvals of the pending diagnostics (each once) into the config. */
function approve(root: string, diagnostics: Diagnostic[]): Approval[] {
  const approvals = [...new Map(diagnostics.flatMap((d) => (d.approval ? [[JSON.stringify(d.approval), d.approval] as const] : []))).values()];
  const path = join(root, 'kumito.config.jsonc');
  writeFileSync(path, JSON.stringify({ ...(JSON.parse(readFileSync(path, 'utf8')) as object), approvals }, null, 2));
  return approvals;
}

/** The diagnostics of the foundation rules and of the test detectors. */
const brief = (diagnostics: Diagnostic[]) => diagnostics.map((d) => `${d.ruleId} ${d.severity}`).sort();

describe('the catalog examples of the six foundation rules', () => {
  const meta = JSON.parse(readFileSync(join(REPO, 'catalog', 'meta.json'), 'utf8')) as {
    exampleBase: { config: Record<string, unknown>; files: Record<string, string> };
  };
  type Example = { level: string; options?: Record<string, unknown>; config?: Record<string, unknown>; file: string; input: string; files?: Files; valid: boolean; count?: number; note: string };
  const ids = ['core/disable-comment', 'core/approval-orphan', 'core/foreign-directive', 'site/disable-reason-length', 'site/disable-unused', 'site/disable-limit'];

  for (const rule of RULES.filter((r) => ids.includes(r.id))) {
    (rule.examples as Example[]).forEach((example, i) => {
      test(`${rule.id} example ${i}: ${example.note}`, async (t) => {
        const value = example.options ? { level: example.level, ...example.options } : example.level;
        const config = { ...meta.exampleBase.config, ...example.config, ...(rule.stop === 'L' ? {} : { rules: { [rule.id]: value } }) };
        const files = { ...meta.exampleBase.files, ...example.files, [example.file]: example.input };
        const found = await run(t, { files, config, detectors: DETECTORS });
        assert.equal(ofRule(found, rule.id).length, example.valid ? 0 : (example.count ?? 1), table(found).join('\n'));
      });
    });
  }
});

describe('pending approval and approval (SPEC-44, SPEC-45)', () => {
  test('one pending diagnostic of the original rule with the value to paste; approved it passes', async (t) => {
    const source = index(COMMENT, TARGET);
    const root = project(t, { 'index.html': source });
    const [pending, ...rest] = await runAt(root, [emptyHref]);
    assert.deepEqual(rest, []);
    assert.deepEqual(pending, {
      ...finding('html/no-empty-href', [at('index.html', source, 'href="#"')]),
      severity: 'pending-approval',
      approval: { file: 'src/index.html', rule: 'html/no-empty-href', reason: REASON, hash: HASH },
    });
    assert.equal(outcomeOf([pending as Diagnostic], false), 'fail');
    approve(root, [pending as Diagnostic]);
    const passed = await runAt(root, [emptyHref]);
    assert.deepEqual(passed, []);
    assert.equal(outcomeOf(passed, false), 'pass');
  });

  test('the hash covers comment, LF and target line; trailing CR and LF are ignored, indentation is not', () => {
    assert.equal(approvalHash(COMMENT, TARGET), HASH);
    for (const end of ['\r', '\n', '\r\n']) assert.equal(approvalHash(COMMENT, TARGET + end), HASH);
    assert.notEqual(approvalHash(COMMENT, ` ${TARGET}`), HASH);
    assert.notEqual(approvalHash(COMMENT, `${TARGET} `), HASH);
    assert.notEqual(approvalHash(COMMENT.replace('print', 'prinu'), TARGET), HASH);
    assert.equal(approvalHash('/* é */', '😀'), `sha256:${createHash('sha256').update('/* é */\n😀', 'utf8').digest('hex')}`);
  });

  test('CRLF and LF sources give the same hash', async (t) => {
    const found = await run(t, { files: { 'index.html': index(COMMENT, TARGET).replaceAll('\n', '\r\n') }, detectors: [emptyHref] });
    assert.deepEqual(found.map((d) => d.approval?.hash), [HASH]);
  });

  // C1-4: only CRLF and LF end a line (catalog), so any other trailing CR is hashed.
  for (const [name, source, line] of [
    ['an extra CR before CRLF', `<title>Home</title>\n${COMMENT}\n${TARGET}\r\r\n`, `${TARGET}\r`],
    ['a lone CR at the end of the file', `<title>Home</title>\n${COMMENT}\n${TARGET}\r`, `${TARGET}\r`],
    ['two lone CRs at the end of the file', `<title>Home</title>\n${COMMENT}\n${TARGET}\r\r`, `${TARGET}\r\r`],
  ] as const) {
    test(`${name} is part of the target line: pending and an orphan, then its own hash passes`, async (t) => {
      const approvals = [{ file: 'src/index.html', rule: 'html/no-empty-href', reason: REASON, hash: HASH }];
      const root = project(t, { 'index.html': source }, { approvals });
      const found = await runAt(root, [emptyHref]);
      assert.deepEqual(brief(found), ['core/approval-orphan error', 'html/no-empty-href pending-approval']);
      const [pasted] = approve(root, found);
      assert.equal(pasted?.hash, `sha256:${createHash('sha256').update(`${COMMENT}\n${line}`, 'utf8').digest('hex')}`);
      assert.deepEqual(await runAt(root, [emptyHref]), []);
    });
  }

  test('an extra CR before CRLF on a CSS target line also changes the hash', async (t) => {
    const comment = '/* kumito-disable-next-line css/no-important -- the vendor widget forces it */';
    const target = '  color: red !important;';
    const approvals = [{ file: 'src/global.css', rule: 'css/no-important', reason: 'the vendor widget forces it', hash: approvalHash(comment, target) }];
    const found = await run(t, { files: { 'global.css': `a {\r\n  ${comment}\r\n${target}\r\r\n}\r\n` }, config: { approvals }, detectors: [important] });
    assert.deepEqual(brief(found), ['core/approval-orphan error', 'css/no-important pending-approval']);
  });

  test('an approval of the LF source passes the CRLF source', async (t) => {
    const approvals = [{ file: 'src/index.html', rule: 'html/no-empty-href', reason: REASON, hash: HASH }];
    const source = index(COMMENT, TARGET).replaceAll('\n', '\r\n');
    assert.deepEqual(await run(t, { files: { 'index.html': source }, config: { approvals }, detectors: [emptyHref] }), []);
  });

  for (const [name, comment, target] of [
    ['one character of the target line', COMMENT, '<a href="#">Tof</a>'],
    ['the reason of the comment', COMMENT.replace('print', 'paper'), TARGET],
  ] as const) {
    test(`changing ${name} makes it pending again and the approval an orphan`, async (t) => {
      const approvals = [{ file: 'src/index.html', rule: 'html/no-empty-href', reason: REASON, hash: HASH }];
      const found = await run(t, { files: { 'index.html': index(comment, target) }, config: { approvals }, detectors: [emptyHref] });
      assert.deepEqual(brief(found), ['core/approval-orphan error', 'html/no-empty-href pending-approval']);
    });
  }

  test('one approval covers two identical pairs in one file, not the same pair in another file', async (t) => {
    const root = project(t, { 'index.html': index(COMMENT, TARGET, COMMENT, TARGET), 'two.html': index(COMMENT, TARGET) });
    const pending = await runAt(root, [emptyHref]);
    assert.equal(pending.length, 3);
    assert.equal(approve(root, pending.filter((d) => d.locations[0]?.file === 'src/index.html')).length, 1);
    assert.deepEqual(table(await runAt(root, [emptyHref])), ['html/no-empty-href @ src/two.html']);
  });

  test('approvals are per rule of a two-rule comment', async (t) => {
    const root = project(t, { 'index.html': index('<!-- kumito-disable-next-line html/no-empty-href, html/button-type -- legacy markup kept for print -->', '<a href="#">Top</a><button>x</button>') });
    const pending = await runAt(root, DETECTORS);
    assert.deepEqual(brief(pending), ['html/button-type pending-approval', 'html/no-empty-href pending-approval']);
    approve(root, ofRule(pending, 'html/button-type'));
    assert.deepEqual(brief(await runAt(root, DETECTORS)), ['html/no-empty-href pending-approval']);
  });

  test('a class C rule passes with "off" as well (TEST-27)', async (t) => {
    const files = { 'global.css': 'a {\n  color: red !important;\n}\n' };
    assert.deepEqual(brief(await run(t, { files, detectors: [important] })), ['css/no-important error']);
    assert.deepEqual(await run(t, { files, config: { rules: { 'css/no-important': 'off' } }, detectors: [important] }), []);
  });

  test('a class C rule passes with an approved disable comment (TEST-27)', async (t) => {
    const comment = '/* kumito-disable-next-line css/no-important -- the vendor widget forces it */';
    const target = '  color: red !important;';
    const root = project(t, { 'global.css': `a {\n  ${comment}\n${target}\n}\n` });
    const pending = await runAt(root, [important]);
    assert.deepEqual(pending.map((d) => [d.ruleId, d.severity, d.stage]), [['css/no-important', 'pending-approval', 'source']]);
    assert.deepEqual(approve(root, pending), [{
      file: 'src/global.css',
      rule: 'css/no-important',
      reason: 'the vendor widget forces it',
      hash: `sha256:${createHash('sha256').update(`${comment}\n${target}`, 'utf8').digest('hex')}`,
    }]);
    const passed = await runAt(root, [important]);
    assert.deepEqual(passed, []);
    assert.equal(outcomeOf(passed, false), 'pass');
  });

  for (const [field, value] of [
    ['reason', 'another reason that was approved'],
    ['file', 'src/other.html'],
    ['rule', 'css/no-important'],
    ['hash', `sha256:${'0'.repeat(64)}`],
  ] as const) {
    test(`an approval that differs only in ${field} does not match: pending and an orphan (SPEC-45)`, async (t) => {
      const approvals = [{ file: 'src/index.html', rule: 'html/no-empty-href', reason: REASON, hash: HASH, [field]: value }];
      const found = await run(t, { files: { 'index.html': index(COMMENT, TARGET) }, config: { approvals }, detectors: [emptyHref] });
      assert.deepEqual(brief(found), ['core/approval-orphan error', 'html/no-empty-href pending-approval']);
    });
  }

  test('a site-stage C finding is suppressed at the last stage, with no unused and no orphan (S1-8)', async (t) => {
    const unused: Detector = {
      id: 'css/unused-class',
      scope: 'once',
      check: (ctx) =>
        ctx.site.files.flatMap((file) =>
          file.kind === 'css'
            ? [...(file.text ?? '').matchAll(/\.gone/g)].map((m) => finding('css/unused-class', [textLocation(ctx, file, m.index, m.index + m[0].length)]))
            : [],
        ),
    };
    const css = '/* kumito-disable-next-line css/unused-class -- kept for the print stylesheet */\n.gone {\n  margin: 0;\n}\n';
    const root = project(t, { 'global.css': css });
    const pending = await runAt(root, [unused]);
    assert.deepEqual(pending.map((d) => [d.ruleId, d.severity, d.stage]), [['css/unused-class', 'pending-approval', 'site']]);
    approve(root, pending);
    assert.deepEqual(await runAt(root, [unused]), []);
  });

  test('an orphan per unmatched approval, in array order, without location', async (t) => {
    const orphan = (file: string, n: number): Approval => ({ file, rule: 'css/no-important', reason: `reason ${n}`, hash: `sha256:${String(n).repeat(64)}` });
    const approvals = [orphan('src/z.css', 1), orphan('src/a.css', 2)];
    const input = await inputOf(project(t, {}, { approvals }));
    const found = await runChecks(input, { registry: registryOf() });
    assert.deepEqual(found.map((d) => [d.ruleId, d.severity, d.stage, d.locations]), [
      ['core/approval-orphan', 'error', 'site', []],
      ['core/approval-orphan', 'error', 'site', []],
    ]);
    approvals.forEach((a, i) => {
      for (const part of [a.file, a.rule, a.reason, a.hash]) assert.ok(found[i]?.message.includes(part), `${i}: ${found[i]?.message}`);
    });
  });
});

describe('look-alikes are not comments (C1-2)', () => {
  const cases: [string, string, string, Record<string, unknown>, Detector][] = [
    ['CSS string and url', 'global.css', '/* kumito-disable-next-line css/no-important -- the vendor widget forces it */\n.x { content: "/* kumito-disable fake */"; b: url("/* htmlhint */"); color: red !important; }\n', {}, important],
    ['JS string, template and regex', 'app.js', '/* kumito-disable-next-line js/no-console -- kept for the support team */\nconsole.log("/* kumito-disable fake */", `// htmlhint`, \'<!-- kumito-disable -->\', /\\/\\* kumito-disable \\*\\//);\n', { globalJs: ['app.js'] }, noConsole],
    ['HTML attribute value', 'index.html', index(COMMENT, '<a href="#" title="<!-- kumito-disable x --> <!-- htmlhint -->">Top</a>'), {}, emptyHref],
  ];
  for (const [name, path, source, config, detector] of cases) {
    test(`${name}: the directive stays valid and its approval passes`, async (t) => {
      const root = project(t, { [path]: source }, config);
      const pending = await runAt(root, [detector]);
      assert.deepEqual(brief(pending), [`${detector.id} pending-approval`]);
      approve(root, pending);
      assert.deepEqual(await runAt(root, [detector]), []);
    });
  }
});

describe('a candidate on the target line invalidates the directive (C1-1)', () => {
  const cases: [string, string, string, Record<string, unknown>, Detector][] = [
    ['CSS', 'global.css', '/* kumito-disable-next-line css/no-important -- the vendor widget forces it */\n.x { color: red !important; } /* kumito-disable\nfoo */\n', {}, important],
    ['JS', 'app.js', '/* kumito-disable-next-line js/no-console -- kept for the support team */\nconsole.log(1); /* kumito-disable\nfoo */\n', { globalJs: ['app.js'] }, noConsole],
    ['HTML', 'index.html', index(COMMENT, `${TARGET} <!-- kumito-disable\nfoo -->`), {}, emptyHref],
  ];
  for (const [name, path, source, config, detector] of cases) {
    test(`${name}: also one that only starts there and ends later`, async (t) => {
      const found = await run(t, { files: { [path]: source }, config, detectors: [detector] });
      assert.deepEqual(brief(found), ['core/disable-comment error', 'core/disable-comment error', `${detector.id} error`]);
    });
  }

  test('an ordinary multi-line comment opening on the target line does not', async (t) => {
    const found = await run(t, { files: { 'index.html': index(COMMENT, `${TARGET} <!-- an ordinary\nnote -->`) }, detectors: [emptyHref] });
    assert.deepEqual(brief(found), ['html/no-empty-href pending-approval']);
  });
});

describe('validity (SPEC-43, SPEC-33)', () => {
  const body = `kumito-disable-next-line html/no-empty-href -- ${REASON}`;
  for (const [name, comment, valid] of [
    ['no spaces inside the delimiters', `<!--${body}-->`, true],
    ['tabs around the parts', `<!--\tkumito-disable-next-line\thtml/no-empty-href\t--\t${REASON}\t-->`, true],
    ['indented', `    <!-- ${body} -->   `, true],
    ['a reason containing "--"', `<!-- ${body} -- and more -->`, true],
    ['a trailing comma', `<!-- kumito-disable-next-line html/no-empty-href, -- ${REASON} -->`, false],
    ['no rule ID', `<!-- kumito-disable-next-line -- ${REASON} -->`, false],
    ['a prototype name as a rule ID', `<!-- kumito-disable-next-line x/constructor -- ${REASON} -->`, false],
    ['one bad ID among good ones', `<!-- kumito-disable-next-line html/no-empty-href, x/y -- ${REASON} -->`, false],
    ['two comments on one line', `<!-- ${body} --><!-- x -->`, false],
  ] as const) {
    test(`${name}: ${valid ? 'valid' : 'core/disable-comment, and nothing is stopped'}`, async (t) => {
      const found = await run(t, { files: { 'index.html': index(comment, TARGET) }, detectors: [emptyHref] });
      assert.deepEqual(brief(found), valid ? ['html/no-empty-href pending-approval'] : ['core/disable-comment error', 'html/no-empty-href error']);
    });
  }

  const long = `html/no-empty-href -- ${REASON}`;
  for (const [name, ...lines] of [
    ['an empty reason', '<!-- kumito-disable-next-line html/no-empty-href --  -->', TARGET],
    ['no reason separator', '<!-- kumito-disable-next-line html/no-empty-href -->', TARGET],
    ['the same rule ID twice', `<!-- kumito-disable-next-line html/no-empty-href, ${long} -->`, TARGET],
    ['an unknown directive', '<!-- kumito-disable foo -->', TARGET],
    ['two lines', `<!-- kumito-disable-next-line\n${long} -->`, TARGET],
    ['code before it on the same line', `<p>x</p> <!-- kumito-disable-next-line ${long} -->`, TARGET],
    ['code after it on the same line', `<!-- kumito-disable-next-line ${long} --> ${TARGET}`],
  ] as const) {
    test(`${name}: core/disable-comment, and nothing is stopped`, async (t) => {
      const found = await run(t, { files: { 'index.html': index(...lines) }, detectors: [emptyHref] });
      assert.deepEqual(brief(found), ['core/disable-comment error', 'html/no-empty-href error']);
    });
  }

  test('no target line: core/disable-comment', async (t) => {
    const found = await run(t, { files: { 'index.html': index(COMMENT, '', '  ') }, detectors: [emptyHref] });
    assert.deepEqual(brief(found), ['core/disable-comment error']);
  });

  test('two consecutive disable comments: the first is invalid, the second stops its line', async (t) => {
    const source = index(COMMENT, COMMENT, TARGET);
    const found = await run(t, { files: { 'index.html': source }, detectors: [emptyHref] });
    assert.deepEqual(brief(found), ['core/disable-comment error', 'html/no-empty-href pending-approval']);
    assert.deepEqual(ofRule(found, 'core/disable-comment')[0]?.locations[0]?.start, at('index.html', source, '<!--').start);
  });

  test('the JS line-comment form is core/disable-comment and stops nothing', async (t) => {
    const source = '// kumito-disable-next-line js/no-console -- kept for the support team\nconsole.log(1);\n';
    const found = await run(t, { files: { 'app.js': source }, config: { globalJs: ['app.js'] }, detectors: [noConsole] });
    assert.deepEqual(brief(found), ['core/disable-comment error', 'js/no-console error']);
  });

  test('one diagnostic per comment, at its start, stage source', async (t) => {
    const source = index('  <!-- kumito-disable html/no-empty-href -->', TARGET);
    const [found] = await run(t, { files: { 'index.html': source } });
    assert.equal(found?.ruleId, 'core/disable-comment');
    assert.equal(found?.stage, 'source');
    assert.equal(found?.locations[0]?.file, 'src/index.html');
    assert.deepEqual(found?.locations[0]?.start, at('index.html', source, '<!--').start);
  });

  test('a class L target: core/disable-comment and the violation remains', async (t) => {
    const script = textDetector('html/no-script-element', /<script\b/g, HTML_KINDS);
    const source = index('<!-- kumito-disable-next-line html/no-script-element -- the widget needs its script -->', '<script></script>');
    const found = await run(t, { files: { 'index.html': source }, detectors: [script] });
    assert.deepEqual(brief(found), ['core/disable-comment error', 'html/no-script-element error']);
  });

  test('a comment naming only files/max-pages: core/disable-comment and the violation remains (TEST-27)', async (t) => {
    const pages: Detector = { id: 'files/max-pages', scope: 'once', check: () => [finding('files/max-pages', [])] };
    const css = '/* kumito-disable-next-line files/max-pages -- the generated site is large */\na { margin: 0; }\n';
    const found = await run(t, { files: { 'global.css': css }, detectors: [pages] });
    assert.deepEqual(table(found), ['core/disable-comment @ src/global.css', 'files/max-pages @ -']);
    assert.deepEqual(brief(found), ['core/disable-comment error', 'files/max-pages error']);
  });

  test('a class O target: core/disable-comment and the violation remains', async (t) => {
    const ending = textDetector('files/line-ending', /margin/g, ['css']);
    const pages: Detector = { id: 'files/max-pages', scope: 'once', check: () => [finding('files/max-pages', [])] };
    const css = '/* kumito-disable-next-line files/line-ending, files/max-pages -- the generated file is kept */\na { margin: 0; }\n';
    const found = await run(t, { files: { 'global.css': css }, detectors: [ending, pages] });
    assert.deepEqual(brief(found), ['core/disable-comment error', 'files/line-ending error', 'files/max-pages error']);
  });
});

describe('unused, reason length and limits (REQ-024)', () => {
  test('site/disable-unused: stage source, the rule as actual, at the comment', async (t) => {
    const source = index(COMMENT, '<p>x</p>');
    const found = await run(t, { files: { 'index.html': source }, detectors: [emptyHref] });
    assert.deepEqual(found.map((d) => [d.ruleId, d.stage, d.actual, d.locations[0]?.start]), [
      ['site/disable-unused', 'source', 'html/no-empty-href', at('index.html', source, '<!--').start],
    ]);
  });

  test('an approval of a comment whose line has no violation is not an orphan (TEST-33)', async (t) => {
    const approvals = [{ file: 'src/index.html', rule: 'html/no-empty-href', reason: REASON, hash: approvalHash(COMMENT, '<p>x</p>') }];
    const found = await run(t, { files: { 'index.html': index(COMMENT, '<p>x</p>') }, config: { approvals }, detectors: [emptyHref] });
    assert.deepEqual(brief(found), ['site/disable-unused error']);
  });

  test('a rule that is off makes the comment unused; its approval is not an orphan', async (t) => {
    const approvals = [{ file: 'src/index.html', rule: 'html/no-empty-href', reason: REASON, hash: HASH }];
    const found = await run(t, { files: { 'index.html': index(COMMENT, TARGET) }, config: { approvals, rules: { 'html/no-empty-href': 'off' } }, detectors: [emptyHref] });
    assert.deepEqual(brief(found), ['site/disable-unused error']);
  });

  for (const [name, locations] of [
    ['only a later location on the target line', [at1('index.html', 1), at1('index.html', 3)]],
    ['the same line number in another file', [at1('layout.html', 3)]],
  ] as const) {
    test(`not suppressed: ${name}`, async (t) => {
      const detector: Detector = {
        id: 'html/no-empty-href',
        scope: 'file',
        check: (ctx) => (ctx.file?.path === 'index.html' ? [finding('html/no-empty-href', [...locations])] : []),
      };
      const found = await run(t, { files: { 'index.html': index(COMMENT, TARGET) }, detectors: [detector] });
      assert.deepEqual(brief(found), ['html/no-empty-href error', 'site/disable-unused error']);
    });
  }

  test('a violation of an unlisted rule on the target line stays an error', async (t) => {
    const found = await run(t, { files: { 'index.html': index(COMMENT, `${TARGET}<button>x</button>`) }, detectors: DETECTORS });
    assert.deepEqual(brief(found), ['html/button-type error', 'html/no-empty-href pending-approval']);
  });

  for (const [length, reported] of [[19, true], [20, false]] as const) {
    test(`a reason of ${length} code points at standard (min 20)`, async (t) => {
      const comment = COMMENT.replace(REASON, '😀'.repeat(length));
      const found = await run(t, { files: { 'index.html': index(comment, TARGET) }, detectors: [emptyHref] });
      assert.deepEqual(ofRule(found, 'site/disable-reason-length').map((d) => [d.stage, d.actual, d.expected]), reported ? [['source', '19', '>= 20']] : []);
    });
  }

  const pair = [COMMENT, TARGET, COMMENT, TARGET];

  test('site/disable-limit per file at 1:1 and per site without location', async (t) => {
    const found = await run(t, {
      files: { 'index.html': index(...pair), 'two.html': index(COMMENT, TARGET) },
      config: { rules: { 'site/disable-limit': { perFile: 1, perSite: 2 } } },
      detectors: [emptyHref],
    });
    const one = { line: 1, column: 1 };
    assert.deepEqual(ofRule(found, 'site/disable-limit').map((d) => [d.stage, d.actual, d.expected, d.locations]), [
      ['site', '3', '<= 2', []],
      ['site', '2', '<= 1', [{ file: 'src/index.html', start: one, end: one }]],
    ]);
  });

  test('a comment with two rules counts once', async (t) => {
    const comment = '<!-- kumito-disable-next-line html/no-empty-href, html/button-type -- legacy markup kept for print -->';
    const found = await run(t, {
      files: { 'index.html': index(comment, TARGET) },
      config: { rules: { 'site/disable-limit': { perFile: 1, perSite: 1 } } },
      detectors: DETECTORS,
    });
    assert.equal(ofRule(found, 'site/disable-limit').length, 0);
  });

  test('each of the three rules can be turned off', async (t) => {
    const comment = '<!-- kumito-disable-next-line html/no-empty-href -- x -->';
    const found = await run(t, {
      files: { 'index.html': index(comment, '<p>x</p>') },
      config: { rules: { 'site/disable-unused': 'off', 'site/disable-reason-length': 'off', 'site/disable-limit': 'off' } },
    });
    assert.deepEqual(found, []);
  });
});

describe('which files and comments are scanned', () => {
  test('unused parts, nested layouts, error pages and orphan CSS are scanned; assets are not', async (t) => {
    const comment = '<!-- htmlhint -->';
    const found = await run(t, {
      files: {
        '_parts/unused.html': `${comment}\n<p>x</p>\n`,
        'docs/layout.html': `${comment}\n<div><kumito-slot></kumito-slot></div>\n`,
        '404.html': `<title>N</title>\n${comment}\n`,
        'unused.css': '/* htmlhint */\n',
        'icon.svg': `<svg xmlns="http://www.w3.org/2000/svg">${comment}</svg>\n`,
        'a.txt': `${comment}\n`,
      },
    });
    assert.deepEqual(ofRule(found, 'core/foreign-directive').map((d) => d.locations[0]?.file).sort(), [
      'src/404.html', 'src/_parts/unused.html', 'src/docs/layout.html', 'src/unused.css',
    ]);
  });

  test('directive-like textarea text in a frameset of a part yields nothing (S1-6)', async (t) => {
    const part = '<frameset><textarea><!-- kumito-disable foo --></textarea>\n<textarea><!-- htmlhint --></textarea>\n';
    const found = await run(t, { files: { '_parts/f.html': part } });
    assert.equal(ofRule(found, 'core/disable-comment').length + ofRule(found, 'core/foreign-directive').length, 0);
  });

  const broken: [string, Files, Record<string, unknown>][] = [
    ['an unclosed CSS rule', { 'global.css': '/* kumito-disable foo */\n/* htmlhint */\n.a { color: red;\n' }, {}],
    ['a module-only JS without import', { 'app.js': '/* kumito-disable foo */\n// jshint\nawait x;\n' }, { globalJs: ['app.js'] }],
    ['a JS syntax error', { 'app.js': '/* kumito-disable foo */\n// jshint\na +;\n' }, { globalJs: ['app.js'] }],
    ['a BOM page', { 'index.html': '\ufeff<title>Home</title>\n<!-- kumito-disable foo -->\n<!-- htmlhint -->\n' }, {}],
  ];
  for (const [name, files, config] of broken) {
    test(`${name} is not scanned, also while the syntax detectors are pending (S3-1)`, async (t) => {
      const found = await run(t, { files, config });
      assert.equal(ofRule(found, 'core/disable-comment').length + ofRule(found, 'core/foreign-directive').length, 0);
    });
  }

  // S1-6: a module without import or export counts as not parsing, so it is not scanned.
  const scripts = { globalJs: ['app.js'] };
  test('// jslint before a top-level await: no directive finding while js/syntax is pending (S1-6)', async (t) => {
    assert.deepEqual(await run(t, { files: { 'app.js': '// jslint\nawait task();\n' }, config: scripts }), []);
  });

  test('// jslint before a top-level await: only one js/syntax when it is registered (S1-6)', async (t) => {
    const found = await run(t, { files: { 'app.js': '// jslint\nawait task();\n' }, config: scripts, detectors: [jsSyntax()] });
    assert.deepEqual(table(found), ['js/syntax @ src/app.js']);
  });

  for (const [name, detectors] of [['pending', []], ['registered', [jsSyntax()]]] as const) {
    test(`control: // jslint before export {} is one core/foreign-directive, js/syntax ${name} (S1-6)`, async (t) => {
      const found = await run(t, { files: { 'app.js': '// jslint\nexport {}\n' }, config: scripts, detectors: [...detectors] });
      assert.deepEqual(table(found), ['core/foreign-directive @ src/app.js']);
    });
  }

  test('a JS module with an import is scanned', async (t) => {
    const found = await run(t, { files: { 'app.js': '// jshint\nimport a from "./b.js";\n' }, config: { globalJs: ['app.js'] } });
    assert.equal(ofRule(found, 'core/foreign-directive').length, 1);
  });
});

// C1-3: valid JavaScript the parser gives up on must not pass with its directives unchecked.
describe('a JavaScript parser failure on valid source is never a silent pass (SPEC-31, SPEC-43)', () => {
  for (const [name, statement] of [
    ['a very long expression', `var a = 1${'+1'.repeat(200_000)};`],
    ['very deep nesting', `var a = ${'['.repeat(100_000)}${']'.repeat(100_000)};`],
  ] as const) {
    test(`${name}: both directives are reported, or the run is kumito/internal`, async (t) => {
      // Added after composeSite, so that only src/check/ is under test.
      const input = await inputOf(project(t));
      const text = `// jslint\n${statement}\n/* kumito-disable foo */\nvar b;\n`;
      const file: SourceFile = { path: 'deep.js', kind: 'js', outPath: null, bytes: new TextEncoder().encode(text), text };
      const found = await runChecks({ ...input, site: { ...input.site, files: [...input.site.files, file] } }, { registry: registryOf() });
      assert.deepEqual(
        brief(found),
        found.some((d) => d.ruleId === 'kumito/internal') ? ['kumito/internal error'] : ['core/disable-comment error', 'core/foreign-directive error'],
      );
    });
  }

  test('a real syntax error is not an internal fault', async (t) => {
    const found = await run(t, { files: { 'app.js': '// jslint\na +;\n' }, config: { globalJs: ['app.js'] } });
    assert.deepEqual(ofRule(found, 'kumito/internal'), []);
  });
});

// REQ-034: whether CSS parses, and which comments it holds, never depends on its source map.
describe('a CSS source-map comment changes no comment check (REQ-034)', () => {
  const MAPS = [
    'data:application/json;charset=bogus,{}',
    'data:application/json;charset=utf-16;base64,e30=',
    'data:application/json,{bad',
    'data:application/json,%E0%A4%A',
    'data:text/plain,x',
    'data:application/json,{}',
  ];
  const map = (value: string) => `/*# sourceMappingURL=${value} */\n`;
  const comment = '/* kumito-disable-next-line css/no-important -- the vendor widget forces it */';
  const target = 'a { color: red !important; }';

  for (const value of MAPS) {
    test(`both comment checks still report with the map ${value}`, async (t) => {
      const css = `/* jslint */\n/* kumito-disable foo */\nbody { margin: 0; }\n${map(value)}`;
      const found = await run(t, { files: { 'global.css': css } });
      assert.deepEqual(found.map((d) => [d.ruleId, d.severity, d.locations[0]?.file, d.locations[0]?.start]), [
        ['core/foreign-directive', 'error', 'src/global.css', { line: 1, column: 1 }],
        ['core/disable-comment', 'error', 'src/global.css', { line: 2, column: 1 }],
      ]);
    });

    test(`an approved disable comment still suppresses, without an orphan, with the map ${value}`, async (t) => {
      const approvals = [{ file: 'src/global.css', rule: 'css/no-important', reason: 'the vendor widget forces it', hash: approvalHash(comment, target) }];
      const found = await run(t, { files: { 'global.css': `${comment}\n${target}\n${map(value)}` }, config: { approvals }, detectors: [important] });
      assert.deepEqual(found, []);
    });
  }

  test('control: a CSS syntax error still gives no comments and no fault', async (t) => {
    const css = `/* jslint */\n/* kumito-disable foo */\n.a { color: red;\n${map(MAPS[0] as string)}`;
    assert.deepEqual(await run(t, { files: { 'global.css': css } }), []);
  });

  const sheet = (text: string): SourceFile => ({ path: 'a.css', kind: 'css', outPath: null, bytes: new TextEncoder().encode(text), text });

  test('the map comment is scanned like any other comment', () => {
    const last = `/*# sourceMappingURL=${MAPS[0]} */`;
    assert.deepEqual(scanComments(sheet(`/* a */\na {}\n${last}\n`)).map((c) => c.raw), ['/* a */', last]);
  });

  // REQ-034, SPEC-31: a parser failure that is not a syntax error must not look like "no comments".
  test('a postcss failure that is not a syntax error is kumito/internal, not an empty scan', async (t) => {
    const input = await inputOf(project(t, { 'global.css': '/* jslint */\nbody { margin: 0; }\n' }));
    t.mock.method(postcss, 'parse', () => {
      throw new TypeError('parser bug');
    });
    assert.throws(() => scanComments(sheet('/* jslint */\n')), /parser bug/);
    const found = await runChecks(input, { registry: registryOf() });
    assert.deepEqual(found.map((d) => [d.ruleId, d.severity, d.stage]), [['kumito/internal', 'error', 'runtime']]);
    assert.equal(outcomeOf(found, false), 'error');
  });
});

// S1-4: the catalog names the first failed condition in the message. The wording is free.
describe('core/disable-comment names the condition that failed (S1-4)', () => {
  const tail = `html/no-empty-href -- ${REASON}`;
  const conditions: [string, string[]][] = [
    ['delimiters', [`<!kumito-disable-next-line ${tail}>`, TARGET]],
    ['one line', [`<!--\nkumito-disable-next-line ${tail}\n-->`, TARGET]],
    ['own line', [`<p>x</p> <!-- kumito-disable-next-line ${tail} -->`, TARGET]],
    ['form', ['<!-- kumito-disable foo -->', TARGET]],
    ['empty reason', ['<!-- kumito-disable-next-line html/no-empty-href -- -->', TARGET]],
    ['unknown rule ID', [`<!-- kumito-disable-next-line css/no-such-rule -- ${REASON} -->`, TARGET]],
    ['no target line', [`<!-- kumito-disable-next-line ${tail} -->`]],
  ];

  async function only(t: Context, files: Files): Promise<string> {
    const found = await run(t, { files });
    assert.deepEqual(brief(found), ['core/disable-comment error']);
    const [d] = found as [Diagnostic];
    assert.match(d.message, /[A-Za-z]{2}/);
    assert.ok(d.fix === null || !/\boff\b|disabl/i.test(d.fix), d.fix ?? '');
    return d.message;
  }

  test('seven failed conditions give seven different messages', async (t) => {
    const messages: string[] = [];
    for (const [, lines] of conditions) messages.push(await only(t, { 'index.html': index(...lines) }));
    assert.equal(new Set(messages).size, conditions.length, conditions.map(([name], i) => `${name}: ${messages[i]}`).join('\n'));
  });

  test('in CSS, an unknown rule ID and a missing target line read differently', async (t) => {
    const unknown = await only(t, { 'global.css': `/* kumito-disable-next-line css/no-such-rule -- ${REASON} */\na { margin: 0; }\n` });
    const noTarget = await only(t, { 'global.css': `a { margin: 0; }\n/* kumito-disable-next-line css/no-important -- ${REASON} */\n` });
    assert.notEqual(unknown, noTarget);
  });
});

describe('scanComments', () => {
  const source = (text: string | null, kind: SourceKind, path = 'x'): SourceFile => ({ path, kind, outPath: null, bytes: new TextEncoder().encode(text ?? ''), text });
  const raws = (text: string, kind: SourceKind, path?: string) => scanComments(source(text, kind, path)).map((c) => c.raw);

  test('HTML: real comment nodes only, noscript and template included', () => {
    const html = '<p title="<!-- a -->">x</p>\n<!-- b -->\n<noscript><!-- c --></noscript>\n<template><!-- d --></template>\n<textarea><!-- e --></textarea>\n<style><!-- f --></style>\n<script>"<!-- g -->"</script>\n';
    assert.deepEqual(raws(html, 'page'), ['<!-- b -->', '<!-- c -->', '<!-- d -->']);
  });

  test('offsets, code-point columns, CRLF and the body', () => {
    const text = '<p>😀</p><!-- a -->\r\n<!-- b\r\nc -->';
    const [a, b] = scanComments(source(text, 'page'));
    assert.deepEqual([a?.body, a?.raw, text.slice(a?.start, a?.end)], [' a ', '<!-- a -->', '<!-- a -->']);
    assert.deepEqual([a?.startPosition, a?.endPosition], [{ line: 1, column: 9 }, { line: 1, column: 19 }]);
    // The body is parse5's comment data, which holds LF only; raw keeps the source CRLF.
    assert.deepEqual([b?.raw, b?.body], ['<!-- b\r\nc -->', ' b\nc ']);
    assert.deepEqual([b?.startPosition, b?.endPosition], [{ line: 2, column: 1 }, { line: 3, column: 6 }]);
  });

  test('CSS: comment tokens only', () => {
    const css = '.a { content: "/* no */"; b: url("/* no */"); c: /* yes */ red; }\n/* two\nlines */\n';
    assert.deepEqual(raws(css, 'css'), ['/* yes */', '/* two\nlines */']);
    assert.equal(scanComments(source(css, 'css'))[0]?.body, ' yes ');
  });

  test('JS: line and block comments; strings, templates, regexes and the hashbang are not comments', () => {
    const js = '#!/usr/bin/env node\n// one\nconst a = "/* no */", b = `// no ${1 /* yes */}`, c = /\\/\\* no/;\n/* two */\n';
    assert.deepEqual(raws(js, 'js'), ['// one', '/* yes */', '/* two */']);
    assert.equal(scanComments(source(js, 'js'))[0]?.body, ' one');
  });

  test('the parse context: document for root and group layouts with <html>, body fragment otherwise', () => {
    const inner = '<frameset><textarea><!-- x --></textarea>';
    assert.equal(raws(inner, 'layout', 'layout.html').length, 1);
    assert.equal(raws(`<html>${inner}`, 'layout', '(g)/layout.html').length, 1);
    assert.equal(raws(inner, 'layout', 'docs/layout.html').length, 0);
    for (const kind of ['page', 'error-page', 'part'] as const) assert.equal(raws(inner, kind).length, 0, kind);
  });

  const FRAMESET = '<frameset><textarea><!-- htmlhint --></textarea></frameset><kumito-slot></kumito-slot>';
  const COMMENTED_HTML = `<!-- <html> -->${FRAMESET}`;
  const SLASH_HTML = `<html/lang="en"><head><title>%s</title></head>${FRAMESET}</html>`;

  test('a group layout is a document only when parse5 reports an html start tag, never by text (S1-5)', () => {
    assert.deepEqual(raws(COMMENTED_HTML, 'layout', '(g)/layout.html'), ['<!-- <html> -->']);
    assert.deepEqual(raws(SLASH_HTML, 'layout', '(g)/layout.html'), ['<!-- htmlhint -->']);
  });

  test('the directive findings of those two group layouts: none and one (S1-5)', async (t) => {
    const commented = await run(t, { files: { '(g)/layout.html': COMMENTED_HTML } });
    assert.equal(ofRule(commented, 'core/foreign-directive').length, 0, table(commented).join());
    const document = await run(t, { files: { '(g)/layout.html': SLASH_HTML } });
    assert.deepEqual(ofRule(document, 'core/foreign-directive').map((d) => [d.actual, d.locations[0]?.file]), [['htmlhint', 'src/(g)/layout.html']]);
  });

  test('nothing, and no throw, for assets, unreadable or unparsable files', () => {
    assert.deepEqual(scanComments(source('<!-- a -->', 'asset', 'a.svg')), []);
    assert.deepEqual(scanComments(source(null, 'page')), []);
    assert.deepEqual(raws('/* a */\n.a {', 'css'), []);
    assert.deepEqual(raws('// a\nawait x;\n', 'js'), []);
    assert.deepEqual(raws('// a\na +;\n', 'js'), []);
    assert.deepEqual(raws('// a\nexport const b = 1;\n', 'js'), ['// a']);
  });
});

describe('core/foreign-directive (REQ-020)', () => {
  test('doc-style CSS and JS comments and /// lines are stripped, HTML comments are not', async (t) => {
    const found = await run(t, {
      files: {
        'global.css': '/** stylelint-disable */\n/* * * prettier-ignore-start */\nbody { margin: 0; }\n',
        'app.js': '/** eslint-disable */\n/// htmlhint\n//  @ts-ignore\n/* [html-validate-disable-next x] */\nvar a = "// jshint";\n',
        'index.html': index('<!-- * eslint-disable -->', '<!-- /// htmlhint -->'),
      },
      config: { globalJs: ['app.js'] },
    });
    assert.deepEqual(found.map((d) => `${d.locations[0]?.file}:${d.locations[0]?.start.line} ${d.ruleId} ${d.actual} ${d.expected}`), [
      'src/app.js:1 core/foreign-directive eslint-disable null',
      'src/app.js:2 core/foreign-directive htmlhint null',
      'src/app.js:3 core/foreign-directive @ts-ignore null',
      'src/app.js:4 core/foreign-directive html-validate-disable-next null',
      'src/global.css:1 core/foreign-directive stylelint-disable null',
      'src/global.css:2 core/foreign-directive prettier-ignore-start null',
    ]);
  });

  test("another tool's directive suppresses nothing", async (t) => {
    const found = await run(t, { files: { 'global.css': '/* stylelint-disable */\na {\n  color: red !important;\n}\n' }, detectors: [important] });
    assert.deepEqual(brief(found), ['core/foreign-directive error', 'css/no-important error']);
  });
});

describe('the body is what the parser reports, never a slice of the source (REQ-029, REQ-030)', () => {
  const source = (text: string, kind: SourceKind, path = 'x'): SourceFile => ({ path, kind, outPath: null, bytes: new TextEncoder().encode(text), text });
  const contexts: [string, SourceKind, string][] = [
    ['body fragment', 'part', '_parts/x.html'],
    ['document', 'layout', 'layout.html'],
  ];
  const forms: [string, string][] = [
    ['<!-- htmlhint--', ' htmlhint'],
    ['<!-- htmlhint--!>', ' htmlhint'],
    ['<!-- htmlhint -', ' htmlhint '],
    ['<!htmlhint>', 'htmlhint'],
    ['<!htmlhint', 'htmlhint'],
    ['</ jslint>', ' jslint'],
    ['</ jslint', ' jslint'],
    ['<!kumito-disable>', 'kumito-disable'],
    ['</ kumito-disable>', ' kumito-disable'],
    ['<!>', ''],
    ['<? jslint ?>', '? jslint ?'],
    ['<![CDATA[x]]>', '[CDATA[x]]'],
  ];
  for (const [context, kind, path] of contexts) {
    for (const [form, body] of forms) {
      test(`${JSON.stringify(form)} in a ${context}: one comment with the parser's data`, () => {
        const text = `<p>x</p>\n${form}`;
        const found = scanComments(source(text, kind, path));
        assert.deepEqual(found.map((c) => [c.kind, c.body, c.raw, c.start, c.end]), [['html', body, form, 9, text.length]]);
        assert.deepEqual(found[0]?.endPosition, positionsOf(text)(text.length));
      });
    }
  }

  test('JS: the script comments --> and <!-- give the text the parser passes', () => {
    const found = scanComments(source('--> jslint\nvar a; <!-- jshint\n', 'js'));
    assert.deepEqual(found.map((c) => [c.kind, c.body, c.raw]), [['line', ' jslint', '--> jslint'], ['line', ' jshint', '<!-- jshint']]);
  });

  const mixed: [string, SourceKind, string, number][] = [
    ['HTML', 'page', '😀\ud800<!-- a -->\r<!-- b\r\n😀 -->\udc00\r\n\r😀<!c></ d>\n<!-- e', 5],
    ['CSS', 'css', '.a::after{content:"😀\ud800"}/* a */\r/* b\r\n😀 */\udc00{}\r\n/* c */😀{}/* d */', 4],
    ['JS', 'js', 'var 𠮷="😀\ud800";/* a */\r// b\u2028/* c\r\n😀 */\r\n/*d*/"\udc00";// e', 5],
    ['one long line', 'part', '😀<!--x-->'.repeat(500), 500],
  ];
  for (const [name, kind, text, count] of mixed) {
    test(`${name}: positions equal positionsOf with astral characters, lone surrogates, lone CR and CRLF`, () => {
      const found = scanComments(source(text, kind));
      assert.equal(found.length, count);
      const position = positionsOf(text);
      for (const c of found) {
        assert.equal(c.raw, text.slice(c.start, c.end));
        assert.deepEqual([c.startPosition, c.endPosition], [position(c.start), position(c.end)], c.raw);
      }
    });
  }
});

describe('repaired and malformed HTML comments are judged like any other (REQ-029, REQ-030)', () => {
  const ROOT_LAYOUT = readFileSync(join(REPO, 'test', 'fixtures', 'check-base', 'src', 'layout.html'), 'utf8');
  /** `[name, file, text before the tail]`: a page and a part are fragments, the root layout a document. */
  const places: [string, string, string][] = [
    ['a page', 'index.html', '<title>Home</title>\n'],
    ['an unused part', '_parts/open.html', '<p>x</p>\n'],
    ['the root layout', 'layout.html', ROOT_LAYOUT],
  ];
  const startOf = (before: string) => ({ line: before.split('\n').length, column: 1 });
  const shape = (diagnostics: Diagnostic[]) => diagnostics.map((d) => [d.ruleId, d.actual, d.locations[0]?.file, d.locations[0]?.start]);

  const directives: [string, string, string][] = [
    ['<!-- htmlhint-- ending at the end of the file', '<!-- htmlhint--', 'htmlhint'],
    ['<!-- htmlhint--!> at the end of the file', '<!-- htmlhint--!>', 'htmlhint'],
    ['<!-- htmlhint--!> before more text', '<!-- htmlhint--!>\n<p>y</p>\n', 'htmlhint'],
    ['<!htmlhint>', '<!htmlhint>\n<p>y</p>\n', 'htmlhint'],
    ['<!htmlhint left open', '<!htmlhint', 'htmlhint'],
    ['</ jslint>', '</ jslint>\n<p>y</p>\n', 'jslint'],
    ['</ jslint left open', '</ jslint', 'jslint'],
  ];
  const disables: [string, string][] = [
    ['<!kumito-disable>', '<!kumito-disable>\n<p>y</p>\n'],
    ['</ kumito-disable>', '</ kumito-disable>\n<p>y</p>\n'],
    ['<!kumito-disable left open', '<!kumito-disable'],
  ];
  for (const [place, path, before] of places) {
    for (const [name, tail, directive] of directives) {
      test(`${name} in ${place}: one core/foreign-directive, ${directive}`, async (t) => {
        const found = await run(t, { files: { [path]: before + tail } });
        assert.deepEqual(shape(found), [['core/foreign-directive', directive, `src/${path}`, startOf(before)]]);
      });
    }

    for (const [name, tail] of disables) {
      test(`${name} in ${place}: one core/disable-comment and no foreign directive`, async (t) => {
        const found = await run(t, { files: { [path]: before + tail } });
        assert.deepEqual(shape(found), [['core/disable-comment', null, `src/${path}`, startOf(before)]]);
      });
    }

    for (const [name, comment] of [
      ['closed by --!>', `<!-- kumito-disable-next-line html/no-empty-href -- ${REASON} --!>`],
      ['written as <!...>', `<!kumito-disable-next-line html/no-empty-href -- ${REASON}>`],
      ['written as </ ...>', `</ kumito-disable-next-line html/no-empty-href -- ${REASON}>`],
    ] as const) {
      test(`a directive ${name} in ${place} stops, counts and matches nothing`, async (t) => {
        const hash = `sha256:${createHash('sha256').update(`${comment}\n${TARGET}`, 'utf8').digest('hex')}`;
        const found = await run(t, {
          files: { [path]: `${before}${comment}\n${TARGET}\n` },
          config: {
            rules: { 'site/disable-limit': { perFile: 0, perSite: 0 } },
            approvals: [{ file: `src/${path}`, rule: 'html/no-empty-href', reason: REASON, hash }],
          },
          detectors: [emptyHref],
        });
        assert.deepEqual(brief(found), ['core/approval-orphan error', 'core/disable-comment error', 'html/no-empty-href error']);
      });
    }
  }

  test('a directive left open with a full disable form is one core/disable-comment, not counted', async (t) => {
    const found = await run(t, {
      files: { 'index.html': `<title>Home</title>\n<!-- kumito-disable-next-line html/no-empty-href -- ${REASON}--` },
      config: { rules: { 'site/disable-limit': { perFile: 0, perSite: 0 } } },
    });
    assert.deepEqual(brief(found), ['core/disable-comment error']);
  });
});

describe('the whitespace of core/foreign-directive is that of String.prototype.trim (S1-6)', () => {
  for (const [name, space] of [['U+00A0', '\u00a0'], ['U+3000', '\u3000'], ['U+000B', '\u000b']] as const) {
    for (const [form, path, text, directive] of [
      ['a CSS block comment', 'global.css', `/* *${space}* @ts-ignore */\nbody { margin: 0; }\n`, '@ts-ignore'],
      ['a JS block comment', 'app.js', `/* *${space}* @ts-ignore */\n`, '@ts-ignore'],
      ['a JS line comment', 'app.js', `// /${space}/ jshint\n`, 'jshint'],
    ] as const) {
      test(`${name} is stripped with the leading run of ${form}`, async (t) => {
        const found = await run(t, { files: { [path]: text }, config: path === 'app.js' ? { globalJs: ['app.js'] } : {} });
        assert.deepEqual(found.map((d) => [d.ruleId, d.actual]), [['core/foreign-directive', directive]]);
      });
    }
  }
});
