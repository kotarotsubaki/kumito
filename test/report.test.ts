/*
 * TEST-5 (SPEC-5, SPEC-6, SPEC-7), TEST-7 (SPEC-9 half) and TEST-8 (SPEC-10): verdict,
 * exit codes, the JSON report, deterministic ordering and the text report.
 * REQ-013 to REQ-015, REQ-017.
 */

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import {
  compareCodePoints,
  compareDiagnostics,
  configInvalid,
  escapeArg,
  internalError,
  ioError,
  outcomeOf,
  renderJson,
  renderText,
  sortDiagnostics,
} from '../src/config/diagnostics.ts';
import type { Diagnostic, Location } from '../src/types.ts';
import { check, summarize } from './helpers/assert.ts';
import { FIXTURES, PKG_VERSION, minimalProject, parseReport, runCli, scratchProject, sourceLayout, writeTree, type Context } from './helpers/layout.ts';

const TOP_KEYS = ['schemaVersion', 'tool', 'version', 'command', 'result', 'summary', 'diagnostics'];
const DIAG_KEYS = ['ruleId', 'severity', 'stage', 'message', 'locations', 'actual', 'expected', 'fix'];

function loc(file: string, line: number, column: number, endLine = line, endColumn = column + 1): Location {
  return { file, start: { line, column }, end: { line: endLine, column: endColumn } };
}

function diag(over: Partial<Diagnostic> = {}): Diagnostic {
  return { ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'm', locations: [], actual: null, expected: null, fix: null, ...over };
}

function assertReportShape(report: any, command: 'check' | 'build'): void {
  assert.deepEqual(Object.keys(report), TOP_KEYS);
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.tool, 'kumito');
  assert.equal(report.version, PKG_VERSION);
  assert.equal(report.command, command);
  assert.deepEqual(Object.keys(report.summary), ['errors', 'pendingApprovals']);
  let errors = 0;
  let pending = 0;
  for (const d of report.diagnostics) {
    const keys = d.severity === 'pending-approval' ? [...DIAG_KEYS, 'approval'] : DIAG_KEYS;
    assert.deepEqual(Object.keys(d), keys);
    for (const l of d.locations) {
      assert.deepEqual(Object.keys(l), ['file', 'start', 'end']);
      assert.deepEqual(Object.keys(l.start), ['line', 'column']);
      assert.deepEqual(Object.keys(l.end), ['line', 'column']);
    }
    if (d.approval !== undefined) assert.deepEqual(Object.keys(d.approval), ['file', 'rule', 'reason', 'hash']);
    if (d.severity === 'error') errors += 1;
    else pending += 1;
  }
  assert.deepEqual(report.summary, { errors, pendingApprovals: pending });
}

describe('TEST-5: verdicts and exit codes through the kumito process', () => {
  test('a passing fixture -> exit 0, result pass, empty diagnostics', async (t) => {
    const layout = sourceLayout(t);
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: join(FIXTURES, 'verdict-pass') });
    assert.equal(r.code, 0, r.stderr);
    const report = parseReport(r.stdout);
    assertReportShape(report, 'check');
    assert.equal(report.result, 'pass');
    assert.deepEqual(report.diagnostics, []);
    assert.deepEqual(report.summary, { errors: 0, pendingApprovals: 0 });
  });

  test('one violation -> exit 1, result fail', async (t) => {
    const layout = sourceLayout(t);
    const cwd = join(FIXTURES, 'verdict-violation');
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd });
    assert.equal(r.code, 1, r.stderr);
    const report = parseReport(r.stdout);
    assertReportShape(report, 'check');
    assert.equal(report.result, 'fail');
    assert.deepEqual(report.summary, { errors: 1, pendingApprovals: 0 });
    assert.deepEqual(report.diagnostics, JSON.parse(readFileSync(join(cwd, 'stand-in.json'), 'utf8')).diagnostics);
  });

  test('only a pending approval -> exit 1, pendingApprovals 1, approval present', async (t) => {
    const layout = sourceLayout(t);
    const cwd = join(FIXTURES, 'verdict-pending');
    const r = await runCli(layout.cli, ['build', '--format', 'json'], { cwd });
    assert.equal(r.code, 1, r.stderr);
    const report = parseReport(r.stdout);
    assertReportShape(report, 'build');
    assert.equal(report.result, 'fail');
    assert.deepEqual(report.summary, { errors: 0, pendingApprovals: 1 });
    assert.deepEqual(report.diagnostics[0].approval, JSON.parse(readFileSync(join(cwd, 'stand-in.json'), 'utf8')).diagnostics[0].approval);
  });

  test('a config error -> exit 2, result error, the session is not called', async (t) => {
    const layout = sourceLayout(t);
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: join(FIXTURES, 'verdict-config-error') });
    assert.equal(r.code, 2, r.stderr);
    const report = parseReport(r.stdout);
    assertReportShape(report, 'check');
    assert.equal(report.result, 'error');
    assert.ok(report.diagnostics.length >= 1);
    for (const d of report.diagnostics) {
      assert.equal(d.ruleId, 'config/invalid');
      assert.deepEqual(d.locations, []);
    }
    assert.deepEqual(layout.calls('session'), []);
  });

  test('a session result with error: true -> exit 2, result error, its diagnostics kept', async (t) => {
    const layout = sourceLayout(t);
    const stand = { diagnostics: [diag({ message: 'refused' })], error: true };
    const cwd = scratchProject(t, { ...minimalProject(), 'stand-in.json': JSON.stringify(stand) });
    const r = await runCli(layout.cli, ['build', '--format', 'json'], { cwd });
    assert.equal(r.code, 2, r.stderr);
    const report = parseReport(r.stdout);
    assert.equal(report.result, 'error');
    assert.deepEqual(report.diagnostics.map((d: Diagnostic) => d.message), ['refused']);
  });

  test('error: true with no diagnostics -> still exit 2 (never pass)', async (t) => {
    const layout = sourceLayout(t);
    const cwd = scratchProject(t, { ...minimalProject(), 'stand-in.json': JSON.stringify({ diagnostics: [], error: true }) });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd });
    assert.equal(r.code, 2);
    assert.equal(parseReport(r.stdout).result, 'error');
  });

  // C1-7 (SPEC-4, SPEC-6): config errors checked inside the session (U4a, e.g. lang missing
  // while html/lang is strict) arrive as config/invalid with error: false; the run is still
  // a config error -> result error, exit 2, never fail/1.
  for (const [name, extra] of [
    ['alone', []],
    ['with a violation', [diag({ ruleId: 'css/no-important', locations: [loc('src/a.css', 3, 1)] })]],
    ['with a pending approval', [{ ...diag({ ruleId: 'files/name-chars', severity: 'pending-approval', locations: [loc('src/index.html', 1, 1)] }), approval: { file: 'src/index.html', rule: 'files/name-chars', reason: 'kept', hash: 'sha256:00' } }]],
  ] as const) {
    test(`C1-7: a session result with config/invalid and error: false (${name}) -> exit 2, result error, diagnostics kept`, async (t) => {
      const layout = sourceLayout(t);
      const invalid = diag({ ruleId: 'config/invalid', stage: 'config', message: 'lang: required when html/lang is strict', fix: 'Set lang.' });
      const stand = { diagnostics: [...extra, invalid], error: false };
      const cwd = scratchProject(t, { ...minimalProject(), 'stand-in.json': JSON.stringify(stand) });
      for (const command of ['check', 'build'] as const) {
        const json = await runCli(layout.cli, [command, '--format', 'json'], { cwd });
        assert.equal(json.code, 2, `${command} json: ${json.stderr}`);
        const report = parseReport(json.stdout);
        assertReportShape(report, command);
        assert.equal(report.result, 'error');
        assert.equal(report.diagnostics.length, stand.diagnostics.length);
        assert.deepEqual(report.diagnostics[0], invalid, 'the unlocated config/invalid comes first, unchanged');
        const text = await runCli(layout.cli, [command, '--format', 'text'], { cwd });
        assert.equal(text.code, 2, `${command} text: ${text.stderr}`);
        assert.ok(text.stdout.startsWith('kumito: error config/invalid lang: required when html/lang is strict\n'), text.stdout);
      }
    });
  }

  test('exit codes are the same with the text format', async (t) => {
    const layout = sourceLayout(t);
    for (const [fixture, code] of [['verdict-pass', 0], ['verdict-violation', 1], ['verdict-pending', 1], ['verdict-config-error', 2]] as const) {
      const r = await runCli(layout.cli, ['check'], { cwd: join(FIXTURES, fixture) });
      assert.equal(r.code, code, fixture);
      assert.throws(() => JSON.parse(r.stdout), `${fixture}: text, not JSON`);
    }
  });

  test('progress written by the session goes to stderr; stdout holds only the report', async (t) => {
    const session = `
export function runSession(command, config, format) {
  process.stderr.write('progress: checking\\n');
  return { diagnostics: [], error: false };
}
`;
    const layout = sourceLayout(t, { session });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()) });
    assert.equal(r.code, 0);
    assert.equal(parseReport(r.stdout).result, 'pass');
    assert.match(r.stderr, /progress: checking/);
  });

  test('diagnostics from the session are reported sorted and without extra keys', async (t) => {
    const layout = sourceLayout(t);
    const diagnostics = [
      { ...diag({ ruleId: 'css/z', locations: [loc('src/b.css', 1, 1)] }), extra: 'dropped' },
      diag({ ruleId: 'css/a', locations: [loc('src/a.css', 2, 1)] }),
      diag({ ruleId: 'core/x', message: 'no location' }),
      { ...diag({ ruleId: 'css/y', locations: [loc('src/a.css', 1, 5)] }), approval: { file: 'x', rule: 'y', reason: 'z', hash: 'h' } },
    ];
    const cwd = scratchProject(t, { ...minimalProject(), 'stand-in.json': JSON.stringify({ diagnostics, error: false }) });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd });
    assert.equal(r.code, 1);
    const report = parseReport(r.stdout);
    assertReportShape(report, 'check');
    assert.deepEqual(report.diagnostics.map((d: Diagnostic) => d.ruleId), ['core/x', 'css/y', 'css/a', 'css/z']);
    assert.ok(!r.stdout.includes('dropped'));
    assert.ok(!('approval' in report.diagnostics[1]), 'approval only for pending-approval');
  });
});

describe('TEST-7: the same input gives byte-identical output regardless of production order', () => {
  // The stand-in emits one diagnostic per file in the order recorded in order.json,
  // which is the order in which the files were created.
  const session = `
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const order = JSON.parse(readFileSync(join(config.projectRoot, 'order.json'), 'utf8'));
  const diagnostics = [];
  for (const name of order) {
    const file = 'src/' + name;
    diagnostics.push({ ruleId: 'files/name-chars', severity: 'error', stage: 'site', message: 'name ' + name, locations: [{ file, start: { line: 1, column: 1 }, end: { line: 1, column: 2 } }], actual: name, expected: null, fix: null });
    diagnostics.push({ ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'same place', locations: [{ file, start: { line: 2, column: 3 }, end: { line: 2, column: 9 } }], actual: null, expected: null, fix: null });
    diagnostics.push({ ruleId: 'css/no-important', severity: 'error', stage: 'composed', message: 'same place', locations: [{ file, start: { line: 2, column: 3 }, end: { line: 2, column: 9 } }, { file: 'src/a.css', start: { line: 9, column: 1 }, end: { line: 9, column: 2 } }], actual: null, expected: null, fix: null });
  }
  diagnostics.push({ ruleId: 'core/unlocated', severity: 'error', stage: 'site', message: 'count ' + order.length, locations: [], actual: null, expected: null, fix: null });
  return { diagnostics, error: false };
}
`;
  const names = ['b.css', 'a.css', '\u{1F600}.css', '\u{FF5E}.css', 'A.css', 'z/index.html', 'a-b.css'];

  function project(t: Context, order: string[]): string {
    const dir = scratchProject(t, { 'kumito.config.jsonc': JSON.stringify({ siteUrl: 'https://example.com' }) });
    for (const name of order) writeTree(dir, { [`src/${name}`]: `/* ${name} */\n` });
    writeFileSync(join(dir, 'order.json'), JSON.stringify(order));
    return dir;
  }

  test('two fixtures differing in file creation order give byte-identical JSON and text', async (t) => {
    const layout = sourceLayout(t, { session });
    const first = project(t, names);
    const second = project(t, [...names].reverse());
    for (const args of [['check', '--format', 'json'], ['build', '--format', 'json'], ['check']]) {
      const a = await runCli(layout.cli, args, { cwd: first });
      const b = await runCli(layout.cli, args, { cwd: second });
      assert.equal(a.code, 1, a.stderr);
      assert.equal(b.code, 1, b.stderr);
      assert.equal(a.stdout, b.stdout, args.join(' '));
    }
    const report = parseReport((await runCli(layout.cli, ['check', '--format', 'json'], { cwd: first })).stdout);
    const files = report.diagnostics.map((d: Diagnostic) => d.locations[0]?.file ?? '');
    assert.equal(files[0], '', 'the diagnostic without a location comes first');
    const ordered = [...new Set(files.slice(1))];
    assert.deepEqual(ordered, ['src/A.css', 'src/a-b.css', 'src/a.css', 'src/b.css', 'src/z/index.html', 'src/\u{FF5E}.css', 'src/\u{1F600}.css'], 'code point order');
  });

  test('running twice on the same input gives the same bytes', async (t) => {
    const layout = sourceLayout(t, { session });
    const dir = project(t, names);
    const a = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
    const b = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
    assert.equal(a.code, 1, a.stderr);
    assert.equal(parseReport(a.stdout).diagnostics.length, names.length * 3 + 1);
    assert.equal(a.stdout, b.stdout);
  });
});

describe('TEST-8: the text report (SPEC-10)', () => {
  test('the text-report fixture matches expected.txt', async (t) => {
    const layout = sourceLayout(t);
    const cwd = join(FIXTURES, 'text-report');
    const expected = readFileSync(join(cwd, 'expected.txt'), 'utf8');
    for (const args of [['check'], ['check', '--format', 'text'], ['build', '--format=text']]) {
      const r = await runCli(layout.cli, args, { cwd });
      // C1-7 (SPEC-6): the fixture's session result holds a config/invalid diagnostic, so exit 2, never 1.
      assert.equal(r.code, 2, r.stderr);
      assert.equal(r.stdout, expected, args.join(' '));
    }
  });

  test('a passing run prints only the summary line', async (t) => {
    const layout = sourceLayout(t);
    const r = await runCli(layout.cli, ['check'], { cwd: join(FIXTURES, 'verdict-pass') });
    assert.equal(r.code, 0);
    assert.equal(r.stdout, '0 errors, 0 pending approvals\n');
  });
});

describe('compareCodePoints and compareDiagnostics (SPEC-9)', () => {
  test('code point order, not UTF-16 unit order', () => {
    assert.ok(compareCodePoints('\u{FF5E}', '\u{1F600}') < 0);
    assert.ok(compareCodePoints('\u{1F600}', '\u{FF5E}') > 0);
    assert.equal(compareCodePoints('a\u{1F600}', 'a\u{1F600}'), 0);
    assert.ok(compareCodePoints('', 'a') < 0);
    assert.ok(compareCodePoints('a', 'ab') < 0);
    assert.ok(compareCodePoints('B', 'a') < 0);
    assert.ok(compareCodePoints('\ud800', '\u{FF5E}') < 0, 'a lone high surrogate is U+D800');
    assert.ok(compareCodePoints('\udfff', '\u{E000}') < 0, 'a lone low surrogate is U+DFFF');
    assert.ok(compareCodePoints('\udfff', '\u{10000}') < 0);
  });

  const base = diag({ ruleId: 'r/b', message: 'm', locations: [loc('src/b.css', 5, 5, 5, 9)] });

  test('each sort key level in turn', () => {
    const lt = (a: Diagnostic, b: Diagnostic, label: string) => {
      assert.ok(compareDiagnostics(a, b) < 0, label);
      assert.ok(compareDiagnostics(b, a) > 0, label);
    };
    lt(diag({ ruleId: 'z/z', locations: [] }), base, 'no location first');
    lt({ ...base, locations: [loc('src/a.css', 9, 9)] }, base, 'file');
    lt({ ...base, locations: [loc('src/\u{FF5E}', 1, 1)] }, { ...base, locations: [loc('src/\u{1F600}', 1, 1)] }, 'file in code point order');
    lt({ ...base, locations: [loc('src/b.css', 4, 9, 9, 9)] }, base, 'start.line');
    lt({ ...base, locations: [loc('src/b.css', 5, 4, 9, 9)] }, base, 'start.column');
    lt({ ...base, ruleId: 'r/a' }, base, 'ruleId');
    lt({ ...base, message: 'l' }, base, 'message');
    lt({ ...base, locations: [loc('src/b.css', 5, 5, 4, 99)] }, base, 'end.line');
    lt({ ...base, locations: [loc('src/b.css', 5, 5, 5, 8)] }, base, 'end.column');
  });

  test('later locations break ties, a shorter list first', () => {
    const two = (file: string, line: number, column: number, endLine = line, endColumn = column + 1) => ({
      ...base,
      locations: [loc('src/b.css', 5, 5, 5, 9), loc(file, line, column, endLine, endColumn)],
    });
    assert.ok(compareDiagnostics(base, two('src/a.css', 1, 1)) < 0, 'shorter list first');
    assert.ok(compareDiagnostics(two('src/a.css', 9, 9), two('src/c.css', 1, 1)) < 0, 'second file');
    assert.ok(compareDiagnostics(two('src/a.css', 1, 9), two('src/a.css', 2, 1)) < 0, 'second start.line');
    assert.ok(compareDiagnostics(two('src/a.css', 1, 1), two('src/a.css', 1, 2)) < 0, 'second start.column');
    assert.ok(compareDiagnostics(two('src/a.css', 1, 1, 1, 5), two('src/a.css', 1, 1, 2, 1)) < 0, 'second end.line');
    assert.ok(compareDiagnostics(two('src/a.css', 1, 1, 1, 5), two('src/a.css', 1, 1, 1, 6)) < 0, 'second end.column');
    const three = { ...two('src/a.css', 1, 1), locations: [...two('src/a.css', 1, 1).locations, loc('src/z.css', 1, 1)] };
    assert.ok(compareDiagnostics(two('src/a.css', 1, 1), three) < 0, 'third location');
  });

  test('remaining fields break ties so only deep-equal diagnostics compare 0', () => {
    const variants: Diagnostic[] = [
      base,
      { ...base, severity: 'pending-approval', approval: { file: 'a', rule: 'r', reason: 'x', hash: 'h' } },
      { ...base, severity: 'pending-approval', approval: { file: 'b', rule: 'r', reason: 'x', hash: 'h' } },
      { ...base, stage: 'composed' },
      { ...base, actual: 'a' },
      { ...base, expected: 'e' },
      { ...base, fix: 'f' },
      { ...base, fix: '' },
    ];
    for (const a of variants) {
      for (const b of variants) {
        const c = compareDiagnostics(a, b);
        if (a === b) check(c === 0, () => `self ${summarize(a)}`);
        else check(c !== 0, () => `${summarize(a)} vs ${summarize(b)}`);
        const r = compareDiagnostics(b, a);
        // === treats 0 and -0 alike; assert.equal (Object.is) would reject -Math.sign(0) on self-comparisons.
        check(Math.sign(c) === -Math.sign(r), () => `antisymmetric: ${c} vs ${r}`);
      }
    }
    assert.equal(compareDiagnostics(base, structuredClone(base)), 0);
    assert.ok(compareDiagnostics({ ...base, fix: null }, { ...base, fix: '' }) < 0, 'null before any string');
  });

  test('sortDiagnostics: every permutation gives the same order; the input is not mutated', () => {
    const set: Diagnostic[] = [
      base,
      diag({ ruleId: 'z', locations: [] }),
      diag({ ruleId: 'a', locations: [] }),
      { ...base, severity: 'pending-approval', approval: { file: 'a', rule: 'r', reason: 'x', hash: 'h' } },
      { ...base, locations: [loc('src/b.css', 5, 5, 5, 9), loc('src/a.css', 1, 1)] },
      { ...base, locations: [loc('src/\u{1F600}.css', 1, 1)] },
    ];
    const expected = sortDiagnostics(set);
    assert.notEqual(expected, set, 'a new array');
    const permute = (items: Diagnostic[]): Diagnostic[][] =>
      items.length <= 1 ? [items] : items.flatMap((x, i) => permute([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [x, ...rest]));
    for (const p of permute(set)) {
      const snapshot = structuredClone(p);
      assert.deepEqual(sortDiagnostics(p), expected);
      assert.deepEqual(p, snapshot);
    }
    assert.deepEqual(expected.map((d) => d.ruleId).slice(0, 2), ['a', 'z']);
  });
});

describe('outcomeOf, renderJson, renderText (SPEC-5, SPEC-7, SPEC-10)', () => {
  test('outcomeOf', () => {
    assert.equal(outcomeOf([], false), 'pass');
    assert.equal(outcomeOf([diag()], false), 'fail');
    assert.equal(outcomeOf([diag({ severity: 'pending-approval' })], false), 'fail');
    assert.equal(outcomeOf([], true), 'error');
    assert.equal(outcomeOf([diag()], true), 'error');
  });

  test('C1-7: outcomeOf is error whenever a config/invalid diagnostic is present, even with error false', () => {
    const invalid = diag({ ruleId: 'config/invalid', stage: 'config', message: 'lang: missing' });
    assert.equal(outcomeOf([invalid], false), 'error');
    assert.equal(outcomeOf([invalid], true), 'error');
    assert.equal(outcomeOf([diag(), invalid], false), 'error');
    assert.equal(outcomeOf([invalid, diag()], false), 'error');
    assert.equal(outcomeOf([diag({ severity: 'pending-approval' }), invalid], false), 'error');
    assert.equal(outcomeOf([diag(), diag(), diag({ ruleId: 'config/invalid' })], false), 'error', 'by ruleId, whatever the stage');
    assert.equal(outcomeOf([configInvalid('siteUrl: missing')], false), 'error');
    assert.equal(outcomeOf([diag({ ruleId: 'config/invalid-x' }), diag({ ruleId: 'x/config/invalid' })], false), 'fail', 'only the exact ruleId');
    assert.equal(outcomeOf([diag({ ruleId: 'Config/Invalid' })], false), 'fail', 'ruleIds are case-sensitive');
    assert.equal(outcomeOf([diag({ ruleId: 'kumito/locked', stage: 'runtime' })], false), 'error', 'a runtime diagnostic is an error even with error false');
  });

  test('renderJson: exact text, key order, extra keys dropped, approval only for pending', () => {
    const pending: Diagnostic = {
      ...diag({ severity: 'pending-approval', locations: [loc('src/a.css', 1, 1)] }),
      approval: { file: 'src/a.css', rule: 'css/no-important', reason: 'r', hash: 'sha256:x' },
    };
    const withExtras = { ...diag({ approval: { file: 'f', rule: 'r', reason: 'r', hash: 'h' } }), extra: 1 } as Diagnostic;
    const text = renderJson('check', '9.9.9', 'fail', [withExtras, pending]);
    const value = JSON.parse(text);
    assert.equal(text, JSON.stringify(value, null, 2) + '\n');
    assert.deepEqual(Object.keys(value), TOP_KEYS);
    assert.equal(value.version, '9.9.9');
    assert.equal(value.result, 'fail');
    assert.deepEqual(value.summary, { errors: 1, pendingApprovals: 1 });
    assert.deepEqual(Object.keys(value.diagnostics[0]), DIAG_KEYS);
    assert.deepEqual(Object.keys(value.diagnostics[1]), [...DIAG_KEYS, 'approval']);
    assert.ok(!text.includes('"extra"'));
  });

  test('renderJson rebuilds nested objects in the documented key order', () => {
    const scrambled = JSON.parse(
      '{"fix":null,"expected":null,"actual":null,"locations":[{"end":{"column":2,"line":1},"start":{"column":1,"line":1},"file":"src/a.css"}],"message":"m","stage":"source","severity":"pending-approval","ruleId":"r","approval":{"hash":"h","reason":"x","rule":"r","file":"f"}}',
    );
    const value = JSON.parse(renderJson('build', '0.0.0', 'fail', [scrambled]));
    assert.deepEqual(Object.keys(value.diagnostics[0]), [...DIAG_KEYS, 'approval']);
    assert.deepEqual(Object.keys(value.diagnostics[0].locations[0]), ['file', 'start', 'end']);
    assert.deepEqual(Object.keys(value.diagnostics[0].locations[0].start), ['line', 'column']);
    assert.deepEqual(Object.keys(value.diagnostics[0].approval), ['file', 'rule', 'reason', 'hash']);
  });

  test('renderJson with no diagnostics', () => {
    assert.equal(
      renderJson('check', '0.0.0', 'pass', []),
      '{\n  "schemaVersion": 1,\n  "tool": "kumito",\n  "version": "0.0.0",\n  "command": "check",\n  "result": "pass",\n  "summary": {\n    "errors": 0,\n    "pendingApprovals": 0\n  },\n  "diagnostics": []\n}\n',
    );
  });

  test('renderText: located and unlocated lines, only non-null fields, the summary line', () => {
    const text = renderText([
      diag({ ruleId: 'config/invalid', stage: 'config', message: 'siteUrl: missing', expected: 'an origin' }),
      diag({ locations: [loc('src/a.css', 3, 1, 3, 18), loc('src/b.css', 1, 1)], message: 'x', actual: 'a', fix: 'f' }),
      { ...diag({ severity: 'pending-approval', locations: [loc('src/c.css', 2, 7)], message: 'p' }), approval: { file: 'f', rule: 'r', reason: 'x', hash: 'h' } },
    ]);
    assert.equal(
      text,
      [
        'kumito: error config/invalid siteUrl: missing',
        '  expected: an origin',
        'src/a.css:3:1 error css/no-important x',
        '  actual: a',
        '  fix: f',
        'src/c.css:2:7 pending-approval css/no-important p',
        '2 errors, 1 pending approvals',
        '',
      ].join('\n'),
    );
  });

  test('renderText: empty list', () => {
    assert.equal(renderText([]), '0 errors, 0 pending approvals\n');
  });

  test('renderText escapes CR, LF, U+2028 and U+2029 so a value cannot add or split a line', () => {
    const text = renderText([
      diag({ locations: [loc('src/a\nb.css', 1, 1)], message: 'one\ntwo\rthree\u2028four\u2029five', expected: 'e\n', actual: 'a\r\n', fix: '\u2028' }),
    ]);
    const lines = text.split('\n');
    check(lines.length === 6, () => summarize(text));
    assert.equal(lines[0], 'src/a\\nb.css:1:1 error css/no-important one\\ntwo\\rthree\\u2028four\\u2029five');
    assert.equal(lines[1], '  expected: e\\n');
    assert.equal(lines[2], '  actual: a\\r\\n');
    assert.equal(lines[3], '  fix: \\u2028');
    assert.equal(lines[4], '1 errors, 0 pending approvals');
    assert.doesNotMatch(text, /[\r\u2028\u2029]/);
  });
});

describe('configInvalid, runtime faults, escapeArg', () => {
  test('configInvalid fills the config/invalid shape', () => {
    assert.deepEqual(configInvalid('siteUrl: missing'), {
      ruleId: 'config/invalid',
      severity: 'error',
      stage: 'config',
      message: 'siteUrl: missing',
      locations: [],
      actual: null,
      expected: null,
      fix: null,
    });
    const d = configInvalid('preset: unknown', 'recommended', 'one of internal-docs, public-docs, relaxed, strict', 'use internal-docs');
    assert.equal(d.actual, 'recommended');
    assert.equal(d.expected, 'one of internal-docs, public-docs, relaxed, strict');
    assert.equal(d.fix, 'use internal-docs');
    assert.ok(!('approval' in d));
  });

  test('the runtime-fault constructors carry stage runtime, no location, and their own kumito/* id', () => {
    assert.deepEqual(ioError('I/O fault: EACCES'), {
      ruleId: 'kumito/io-error',
      severity: 'error',
      stage: 'runtime',
      message: 'I/O fault: EACCES',
      locations: [],
      actual: null,
      expected: null,
      fix: null,
    });
    assert.deepEqual(internalError('internal fault: x'), {
      ruleId: 'kumito/internal',
      severity: 'error',
      stage: 'runtime',
      message: 'internal fault: x',
      locations: [],
      actual: null,
      expected: null,
      fix: null,
    });
  });

  test('a runtime fault is rendered like any diagnostic (text and JSON) and counts as an error', () => {
    const d = ioError('I/O fault: EACCES');
    assert.equal(renderText([d]), 'kumito: error kumito/io-error I/O fault: EACCES\n1 errors, 0 pending approvals\n');
    const report = JSON.parse(renderJson('check', '0.0.0', outcomeOf([d], false), [d]));
    assert.equal(report.result, 'error');
    assert.deepEqual(report.summary, { errors: 1, pendingApprovals: 0 });
    assert.deepEqual(report.diagnostics[0].locations, []);
  });

  test('escapeArg: quoted, escaped, bounded, never a control or line terminator', () => {
    assert.equal(escapeArg('lint', 64), '"lint"');
    assert.equal(escapeArg('a"b\\c', 64), '"a\\"b\\\\c"');
    assert.equal(escapeArg('a\nb', 64), '"a\\nb"');
    assert.equal(escapeArg('\u2028\u2029\u0085\u007f', 64).toLowerCase(), '"\\u2028\\u2029\\u0085\\u007f"');
    const cut = escapeArg('x'.repeat(70), 64);
    assert.ok(cut.startsWith(`"${'x'.repeat(64)}`) && !cut.includes('x'.repeat(65)) && cut.includes('…'), cut);
    const pairs = escapeArg('\u{1F600}'.repeat(70), 64);
    assert.ok(pairs.startsWith(`"${'\u{1F600}'.repeat(64)}`) && !pairs.includes('\u{1F600}'.repeat(65)) && pairs.includes('…'), 'cut by code points');
    assert.doesNotMatch(pairs, /[\ud800-\udbff](?![\udc00-\udfff])/, 'never cut inside a pair');
    assert.ok(!escapeArg('x'.repeat(64), 64).includes('…'), 'not cut at exactly max');
    assert.equal(escapeArg('\ud800', 64), '"\\ud800"');
    const controls = Array.from({ length: 30_000 }, (_, i) => String.fromCharCode(i % 0xa0)).join('');
    const out = escapeArg(controls, 64);
    assert.doesNotMatch(out, /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u);
    assert.ok(out.length <= 6 * 64 + 3, `bounded: ${out.length}`);
  });
});
