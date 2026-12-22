/*
 * Issue #28, sections 1 and 2: the diagnostic IDs of runtime faults (SPEC-31), the outcome
 * computation, and the report faults #26 and #27. REQ-001 to REQ-009, REQ-024, REQ-025.
 * Deferred plan-review findings S1-1, S1-2, S2-2 and S3-1.
 *
 * Every test that needs the process to be in a given state waits for a marker file the
 * stand-in session writes (ready / held / fault-owned / ...), never for a fixed time. The
 * end of a command is the process `exit`, not the close of a pipe.
 */

import assert from 'node:assert/strict';
import fs, { chmodSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { describe, test } from 'node:test';
import * as diagnosticsModule from '../src/config/diagnostics.ts';
import { escapeArg, internalError, interrupted, ioError, outcomeOf, renderLine, renderText } from '../src/config/diagnostics.ts';
import { loadConfig, validationFault } from '../src/config/load.ts';
import type { Diagnostic } from '../src/types.ts';
import { check, expectKind, summarize } from './helpers/assert.ts';
import {
  REPO,
  childEnv,
  linesOf,
  minimalProject,
  onCleanup,
  parseReport,
  runCli,
  scratchProject,
  sourceLayout,
  waitForFile,
} from './helpers/layout.ts';
import { spawnCollected } from './helpers/process.ts';

const SETTLE_MS = 60_000;
const BOUND_MS = 10_000;

const RUNTIME_IDS = ['kumito/locked', 'kumito/unsafe-outdir', 'kumito/interrupted', 'kumito/io-error', 'kumito/input-changed', 'kumito/port-in-use', 'kumito/internal'];

function violation(over: Partial<Diagnostic> = {}): Diagnostic {
  return { ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'm', locations: [], actual: null, expected: null, fix: null, ...over };
}

function runtime(ruleId: string, message = 'm'): Diagnostic {
  return { ruleId, severity: 'error', stage: 'runtime', message, locations: [], actual: null, expected: null, fix: null };
}

/** The shared shape of every runtime fault (REQ-001, REQ-024). */
function assertRuntimeFault(d: any, ruleId: string, message: string | RegExp, context: string): void {
  check(d.ruleId === ruleId, () => `${context}: ruleId ${summarize(d)}`);
  check(d.severity === 'error', () => `${context}: severity ${summarize(d)}`);
  check(d.stage === 'runtime', () => `${context}: stage ${summarize(d)}`);
  check(Array.isArray(d.locations) && d.locations.length === 0, () => `${context}: locations ${summarize(d)}`);
  check(d.actual === null && d.expected === null && d.fix === null, () => `${context}: actual/expected/fix ${summarize(d)}`);
  check(typeof message === 'string' ? d.message === message : message.test(d.message), () => `${context}: message ${summarize(d.message)}`);
}

describe('the constructors replace fault() (REQ-001, REQ-004)', () => {
  test('ioError, internalError and interrupted build the exact SPEC-31 runtime diagnostic', () => {
    for (const [make, ruleId] of [
      [ioError, 'kumito/io-error'],
      [internalError, 'kumito/internal'],
      [interrupted, 'kumito/interrupted'],
    ] as const) {
      assert.deepEqual(make('I/O fault: EACCES'), {
        ruleId,
        severity: 'error',
        stage: 'runtime',
        message: 'I/O fault: EACCES',
        locations: [],
        actual: null,
        expected: null,
        fix: null,
      });
    }
  });

  test('the ID follows the constructor, never the message text', () => {
    assert.equal(ioError('internal fault: looks internal').ruleId, 'kumito/io-error');
    assert.equal(internalError('I/O fault: looks like io').ruleId, 'kumito/internal');
    assert.equal(interrupted('I/O fault: or internal fault').ruleId, 'kumito/interrupted');
  });

  test('every call returns a new object with a new locations array', () => {
    const a = ioError('x');
    const b = ioError('x');
    assert.notEqual(a, b);
    assert.notEqual(a.locations, b.locations);
    a.locations.push({ file: 'f', start: { line: 1, column: 1 }, end: { line: 1, column: 2 } });
    assert.deepEqual(b.locations, []);
  });

  test('a message is kept as given, whatever it holds', () => {
    for (const message of ['', 'x'.repeat(10_000), 'multi\nline\u2028text', 'quote " and \\ backslash']) {
      assert.equal(internalError(message).message, message);
    }
  });

  test('fault() is gone from diagnostics.ts', () => {
    assert.equal('fault' in diagnosticsModule, false, 'fault is replaced by two (three) constructors');
  });

  test('the removed fault rule id appears nowhere in src/ or test/ (comments and tests included)', () => {
    const needle = ['internal', 'fault'].join('/');
    const hits: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (/\.(ts|json|jsonc|md)$/.test(entry.name) && readFileSync(path, 'utf8').includes(needle)) hits.push(path.slice(REPO.length + 1));
      }
    };
    walk(join(REPO, 'src'));
    walk(join(REPO, 'test'));
    assert.deepEqual(hits, []);
  });
});

describe('outcomeOf (REQ-005, REQ-024)', () => {
  test('each of the seven kumito/* runtime diagnostics gives error with error false', () => {
    for (const ruleId of RUNTIME_IDS) {
      assert.equal(outcomeOf([runtime(ruleId)], false), 'error', ruleId);
      assert.equal(outcomeOf([runtime(ruleId)], true), 'error', ruleId);
    }
  });

  test('a runtime diagnostic wins over violations, in any position', () => {
    for (const ruleId of RUNTIME_IDS) {
      assert.equal(outcomeOf([violation(), runtime(ruleId)], false), 'error', ruleId);
      assert.equal(outcomeOf([runtime(ruleId), violation({ severity: 'pending-approval' })], false), 'error', ruleId);
    }
  });

  test('the stage decides, not the ID: any diagnostic with stage runtime is an error', () => {
    assert.equal(outcomeOf([runtime('some/other-id')], false), 'error');
  });

  test('only violations or pending approvals give fail', () => {
    assert.equal(outcomeOf([violation()], false), 'fail');
    assert.equal(outcomeOf([violation({ severity: 'pending-approval' })], false), 'fail');
    assert.equal(outcomeOf([violation(), violation({ stage: 'composed' }), violation({ stage: 'site' }), violation({ stage: 'config', ruleId: 'x/config' })], false), 'fail');
  });

  test('no diagnostics gives pass; with error true gives error; config/invalid stays error', () => {
    assert.equal(outcomeOf([], false), 'pass');
    assert.equal(outcomeOf([], true), 'error');
    assert.equal(outcomeOf([violation({ ruleId: 'config/invalid', stage: 'config' })], false), 'error');
  });
});

describe('renderLine (SPEC-10 without a position, OQ-E)', () => {
  test('one line, no summary, the form of a renderText record line', () => {
    const d = runtime('kumito/internal', 'dev server is not available: "x"');
    assert.equal(renderLine(d), 'kumito: error kumito/internal dev server is not available: "x"\n');
    assert.equal(renderLine(d) + '1 errors, 0 pending approvals\n', renderText([d]), 'the same record line as renderText');
  });

  test('CR, LF, U+2028 and U+2029 are escaped, so the output is exactly one line', () => {
    const text = renderLine(runtime('kumito/io-error', 'a\nb\rc\u2028d\u2029e'));
    assert.equal(text, 'kumito: error kumito/io-error a\\nb\\rc\\u2028d\\u2029e\n');
    assert.equal(linesOf(text).length, 1);
    assert.doesNotMatch(text.slice(0, -1), /[\r\n\u2028\u2029]/);
  });

  test('an empty message and a very long message still give one line', () => {
    assert.equal(renderLine(runtime('kumito/interrupted', '')), 'kumito: error kumito/interrupted \n');
    const long = renderLine(runtime('kumito/internal', `${'x'.repeat(50_000)}\n`));
    assert.equal(linesOf(long).length, 1);
    assert.ok(long.endsWith('\\n\n'));
  });
});

describe('validationFault: the ID is chosen by the error code, never by text (REQ-002, REQ-003, OQ-C)', () => {
  const withCode = (code: unknown, message = 'boom'): Error => Object.assign(new Error(message), { code });

  test('an errno-style code is a filesystem failure: kumito/io-error with the exact message', () => {
    for (const code of ['EACCES', 'EIO', 'EMFILE', 'EPERM', 'EBUSY', 'E2BIG']) {
      assertRuntimeFault(validationFault(withCode(code), 'k.jsonc'), 'kumito/io-error', `I/O fault: cannot validate the config file k.jsonc: ${code}`, code);
    }
  });

  test('anything else is kumito/internal: TypeError, no code, ERR_* codes, odd codes, non-errors', () => {
    const cases: unknown[] = [
      new TypeError('boom'),
      new Error('EACCES: looks like a filesystem failure in its text'),
      withCode('ERR_INVALID_ARG_TYPE'),
      withCode('ERR_X'),
      withCode('eacces'),
      withCode(13),
      withCode(undefined),
      withCode(''),
      'a string',
      null,
      undefined,
      { code: 'EACCES' },
    ];
    for (const error of cases) {
      const d = validationFault(error, 'k.jsonc');
      assertRuntimeFault(d, 'kumito/internal', /^internal fault: cannot validate the config file k\.jsonc: /, summarize(error));
    }
  });

  test('the reason of an internal fault is in the message', () => {
    assert.match(validationFault(new TypeError('unique-reason-text'), 'k.jsonc').message, /unique-reason-text/);
  });

  test('loadConfig: a filesystem error thrown while validating is kumito/io-error, a TypeError is kumito/internal', (t) => {
    const dir = scratchProject(t, minimalProject());
    const original = fs.readdirSync;
    let thrown: unknown;
    const fake = function (this: unknown, path: unknown, ...rest: unknown[]): unknown {
      if (typeof path === 'string' && resolve(path) === resolve(dir)) throw thrown;
      return (original as (...a: unknown[]) => unknown).call(this, path, ...rest);
    };
    (fs as { readdirSync: unknown }).readdirSync = fake;
    syncBuiltinESMExports();
    try {
      thrown = Object.assign(new Error('EIO: simulated'), { code: 'EIO', syscall: 'scandir' });
      const io = expectKind(loadConfig(undefined, dir), 'fault', 'EIO').diagnostic;
      assertRuntimeFault(io, 'kumito/io-error', 'I/O fault: cannot validate the config file kumito.config.jsonc: EIO', 'EIO');
      thrown = new TypeError('simulated bug');
      const internal = expectKind(loadConfig(undefined, dir), 'fault', 'TypeError').diagnostic;
      assertRuntimeFault(internal, 'kumito/internal', /^internal fault: cannot validate the config file kumito\.config\.jsonc: /, 'TypeError');
      assert.match(internal.message, /simulated bug/);
    } finally {
      (fs as { readdirSync: unknown }).readdirSync = original;
      syncBuiltinESMExports();
    }
  });
});

describe('every fault of section 1 through the real CLI: ID, stage, severity, locations, message, exit 2 (REQ-024)', { timeout: 300_000 }, () => {
  const internalCases: [string, string | false, string | RegExp][] = [
    ['an absent session entry', false, /^internal fault: /],
    ['a session module that fails to load', `throw new Error('load failure');`, /^internal fault: /],
    ['a session module with a syntax error', `export function runSession( {`, /^internal fault: /],
    ['a runSession that is not a function', `export const runSession = { diagnostics: [], error: false };`, 'internal fault: runSession is not exported as a function'],
    ['no runSession export at all', `export function runCheck() {}`, 'internal fault: runSession is not exported as a function'],
    ['a null result', `export function runSession() { return null; }`, 'internal fault: runSession returned a malformed result'],
    ['a result whose diagnostics is not an array', `export function runSession() { return { diagnostics: 1, error: false }; }`, 'internal fault: runSession returned a malformed result'],
    ['a result whose error is not a boolean', `export function runSession() { return { diagnostics: [], error: 'no' }; }`, 'internal fault: runSession returned a malformed result'],
    ['a throw', `export function runSession() { throw new Error('boom'); }`, /^internal fault: boom/],
    ['a rejection', `export async function runSession() { throw new Error('rejected'); }`, /^internal fault: rejected/],
  ];
  for (const [name, session, message] of internalCases) {
    for (const format of ['json', 'text'] as const) {
      test(`${name} -> one kumito/internal, ${format}`, async (t) => {
        const layout = sourceLayout(t, { session });
        const r = await runCli(layout.cli, ['check', '--format', format], { cwd: scratchProject(t, minimalProject()) });
        assert.equal(r.code, 2, r.stdout + r.stderr);
        if (format === 'json') {
          const report = parseReport(r.stdout);
          assert.equal(report.result, 'error');
          assert.equal(report.diagnostics.length, 1);
          assertRuntimeFault(report.diagnostics[0], 'kumito/internal', message, name);
        } else {
          assert.match(r.stdout, /^kumito: error kumito\/internal internal fault: [^\n]*\n1 errors, 0 pending approvals\n$/);
        }
      });
    }
  }

  test('a failed stderr write is kumito/io-error with the existing message', async (t) => {
    const session = `export function runSession() { process.stderr.write('progress\\n'); return { diagnostics: [], error: false }; }`;
    const layout = sourceLayout(t, { session });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()), close: ['stderr'] });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2);
    const report = parseReport(r.stdout);
    assert.equal(report.result, 'error');
    assert.equal(report.diagnostics.length, 1);
    assertRuntimeFault(report.diagnostics[0], 'kumito/io-error', 'I/O fault: writing to stderr failed', 'closed stderr');
  });

  // S2-2: the failure is injected at the real write boundary of the stream (`_write`), so it
  // is reached whether the CLI writes through `process.stderr.write` or through
  // `Writable.prototype.write.call(process.stderr, ...)`. The marker proves it was reached.
  test('S2-2: a stderr write that fails at the stream boundary is kumito/io-error and exit 2', async (t) => {
    const session = `
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  process.stderr._write = (chunk, encoding, callback) => {
    writeFileSync(join(config.projectRoot, 'injection-reached'), '');
    callback(Object.assign(new Error('injected'), { code: 'EIO' }));
  };
  process.stderr.write('progress\\n');
  return { diagnostics: [], error: false };
}
`;
    const layout = sourceLayout(t, { session });
    const dir = scratchProject(t, minimalProject());
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
    assert.equal(r.timedOut, false);
    assert.equal(existsSync(join(dir, 'injection-reached')), true, 'the injected write failure was reached');
    assert.equal(r.code, 2, r.stderr);
    const report = parseReport(r.stdout);
    assert.equal(report.result, 'error');
    assert.deepEqual(report.diagnostics.map((d: any) => d.ruleId), ['kumito/io-error']);
    assertRuntimeFault(report.diagnostics[0], 'kumito/io-error', 'I/O fault: writing to stderr failed', 'injected');
  });

  test('a missing configuration file and a syntax error stay config/invalid (not a runtime fault)', async (t) => {
    const layout = sourceLayout(t);
    const missing = await runCli(layout.cli, ['check', '--format', 'json', '--config', 'missing.jsonc'], { cwd: scratchProject(t, {}) });
    assert.equal(missing.code, 2);
    const a = parseReport(missing.stdout);
    assert.deepEqual(a.diagnostics.map((d: any) => [d.ruleId, d.stage, d.message]), [['config/invalid', 'config', 'config file not found: missing.jsonc']]);
    const syntax = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, { 'kumito.config.jsonc': '{ broken' }) });
    assert.equal(syntax.code, 2);
    assert.deepEqual(parseReport(syntax.stdout).diagnostics.map((d: any) => d.ruleId), ['config/invalid']);
  });

  test(
    'an unreadable configuration file (EACCES) is kumito/io-error, stage runtime, exit 2',
    { skip: process.platform === 'win32' || process.getuid?.() === 0 ? 'chmod cannot deny reading on win32 or to root' : false },
    async (t) => {
      const dir = scratchProject(t, minimalProject());
      const file = join(dir, 'kumito.config.jsonc');
      onCleanup(dir, () => chmodSync(file, 0o644));
      chmodSync(file, 0o000);
      const layout = sourceLayout(t);
      const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
      assert.equal(r.code, 2);
      const report = parseReport(r.stdout);
      assert.equal(report.diagnostics.length, 1);
      assertRuntimeFault(report.diagnostics[0], 'kumito/io-error', 'I/O fault: cannot read the config file kumito.config.jsonc: EACCES', 'EACCES');
    },
  );
});

describe('result and exit code of what a session returns (REQ-005, REQ-024)', { timeout: 300_000 }, () => {
  const run = async (t: Parameters<typeof sourceLayout>[0], standIn: unknown, format: 'json' | 'text') => {
    const layout = sourceLayout(t);
    const dir = scratchProject(t, { ...minimalProject(), 'stand-in.json': JSON.stringify(standIn) });
    return runCli(layout.cli, ['check', '--format', format], { cwd: dir });
  };

  for (const ruleId of RUNTIME_IDS) {
    test(`${ruleId} with error false -> result error, exit 2`, async (t) => {
      const r = await run(t, { diagnostics: [runtime(ruleId, 'stand-in fault')], error: false }, 'json');
      assert.equal(r.code, 2, r.stdout + r.stderr);
      const report = parseReport(r.stdout);
      assert.equal(report.result, 'error');
      assert.deepEqual(report.diagnostics.map((d: any) => d.ruleId), [ruleId]);
      assert.deepEqual(report.summary, { errors: 1, pendingApprovals: 0 });
    });
  }

  test('a runtime diagnostic among violations and in the text report -> exit 2', async (t) => {
    const r = await run(t, { diagnostics: [violation(), runtime('kumito/locked')], error: false }, 'text');
    assert.equal(r.code, 2);
    assert.match(r.stdout, /kumito: error kumito\/locked m\n/);
  });

  test('only violations or pending approvals -> result fail, exit 1', async (t) => {
    for (const diagnostics of [[violation()], [violation({ severity: 'pending-approval' })], [violation(), violation({ severity: 'pending-approval' })]]) {
      const r = await run(t, { diagnostics, error: false }, 'json');
      assert.equal(r.code, 1, r.stdout + r.stderr);
      assert.equal(parseReport(r.stdout).result, 'fail');
    }
  });

  test('no diagnostics -> pass, exit 0; with error true -> error, exit 2', async (t) => {
    const pass = await run(t, { diagnostics: [], error: false }, 'json');
    assert.equal(pass.code, 0);
    assert.equal(parseReport(pass.stdout).result, 'pass');
    const error = await run(t, { diagnostics: [], error: true }, 'json');
    assert.equal(error.code, 2);
    assert.equal(parseReport(error.stdout).result, 'error');
  });
});

describe('a missing or malformed dev entry: one kumito/internal line on stderr (REQ-007)', { timeout: 300_000 }, () => {
  const cases: [string, string | false][] = [
    ['absent', false],
    ['a module that fails to load', `throw new Error('load failure');`],
    ['no runDev export', `export function runServer() { return 'pass'; }`],
    ['a runDev that is not a function', `export const runDev = 'pass';`],
    ['a malformed outcome', `export function runDev() { return 'maybe'; }`],
    ['a throw', `export function runDev() { throw new Error('dev boom'); }`],
  ];
  for (const [name, dev] of cases) {
    test(`${name}: exactly one line, empty stdout, exit 2`, async (t) => {
      const layout = sourceLayout(t, { dev });
      const r = await runCli(layout.cli, ['dev'], { cwd: scratchProject(t, {}) });
      assert.equal(r.code, 2);
      assert.equal(r.stdout, '');
      assert.match(r.stderr, /^kumito: error kumito\/internal \S[^\n]*\n$/);
      assert.equal(linesOf(r.stderr).length, 1);
    });
  }

  test('the reason is escaped with escapeArg(reason, 128): a multi-line reason stays one line', async (t) => {
    const reason = 'dev boom\nsecond line';
    const layout = sourceLayout(t, { dev: `export function runDev() { throw new Error(${JSON.stringify(reason)}); }` });
    const r = await runCli(layout.cli, ['dev'], { cwd: scratchProject(t, {}) });
    assert.equal(r.code, 2);
    assert.equal(r.stdout, '');
    assert.equal(r.stderr, `kumito: error kumito/internal dev server is not available: ${escapeArg(reason, 128)}\n`);
  });

  test('a very long reason is cut at 128 code points', async (t) => {
    const reason = 'r'.repeat(1000);
    const layout = sourceLayout(t, { dev: `export async function runDev() { throw new Error(${JSON.stringify(reason)}); }` });
    const r = await runCli(layout.cli, ['dev'], { cwd: scratchProject(t, {}) });
    assert.equal(r.code, 2);
    assert.equal(r.stderr, `kumito: error kumito/internal dev server is not available: ${escapeArg(reason, 128)}\n`);
    assert.ok(!r.stderr.includes('r'.repeat(129)));
  });

  test('dev never prints JSON, with or without --config', async (t) => {
    const layout = sourceLayout(t, { dev: false });
    for (const args of [['dev'], ['dev', '--config', 'k.jsonc'], ['dev', '--port', '8080']]) {
      const r = await runCli(layout.cli, args, { cwd: scratchProject(t, minimalProject()) });
      assert.equal(r.code, 2, args.join(' '));
      assert.equal(r.stdout, '');
    }
  });
});

// A session that returns about 8 MB of diagnostics, so the report cannot fit in a pipe.
const BIG_SESSION = `
export function runSession() {
  const diagnostics = [];
  for (let i = 0; i < 20000; i += 1) {
    diagnostics.push({ ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'x'.repeat(100) + i, locations: [{ file: 'src/f' + String(i).padStart(6, '0') + '.css', start: { line: 1, column: 1 }, end: { line: 1, column: 2 } }], actual: null, expected: null, fix: null });
  }
  return { diagnostics, error: false };
}
`;

describe('#26: a render or write failure after the report started ends loudly (REQ-008, REQ-025)', { timeout: 300_000 }, () => {
  for (const format of ['json', 'text'] as const) {
    test(`a render failure (${format}): no report on stdout, one kumito/internal line on stderr, exit 2`, async (t) => {
      // `{ diagnostics: [null] }` passes the entry check, then makes sorting throw after the report was claimed.
      const layout = sourceLayout(t);
      const dir = scratchProject(t, { ...minimalProject(), 'stand-in.json': JSON.stringify({ diagnostics: [null], error: false }) });
      const r = await runCli(layout.cli, ['check', '--format', format], { cwd: dir });
      assert.equal(r.timedOut, false);
      assert.equal(r.code, 2, r.stdout + r.stderr);
      assert.equal(r.stdout, '', 'no report, and never a second one');
      assert.match(r.stderr, /^kumito: error kumito\/internal \S[^\n]*\n$/);
      assert.equal(linesOf(r.stderr).length, 1);
    });
  }

  test('a stdout that is already closed (text report): exit 2, one kumito/io-error line on stderr', async (t) => {
    const layout = sourceLayout(t);
    const r = await runCli(layout.cli, ['build'], { cwd: scratchProject(t, minimalProject()), close: ['stdout'] });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2);
    assert.match(r.stderr, /^kumito: error kumito\/io-error \S[^\n]*\n$/);
    assert.equal(linesOf(r.stderr).length, 1);
  });

  test('a stdout destroyed by the reader while a large JSON report is written: exit 2, a prefix of one report, one kumito/io-error line', async (t) => {
    const layout = sourceLayout(t, { session: BIG_SESSION });
    const dir = scratchProject(t, minimalProject());
    const run = spawnCollected(process.execPath, [layout.cli, 'check', '--format', 'json'], { cwd: dir, env: childEnv() });
    t.after(() => run.child.kill('SIGKILL'));
    run.child.stdout?.once('data', () => run.child.stdout?.destroy());
    const r = await run.finish(SETTLE_MS);
    assert.equal(r.code, 2);
    check(r.stdout.startsWith('{\n  "schemaVersion": 1,'), () => summarize(r.stdout.slice(0, 60)));
    const end = r.stdout.indexOf('\n}\n');
    check(end === -1 || end === r.stdout.length - 3, () => 'at most one JSON value');
    assert.match(r.stderr, /^kumito: error kumito\/io-error \S[^\n]*\n$/);
    assert.equal(linesOf(r.stderr).length, 1);
  });

  test('a stdout and a stderr that are both closed: exit 2 at once, nothing hangs', async (t) => {
    const layout = sourceLayout(t);
    const started = performance.now();
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()), close: ['stdout', 'stderr'], timeoutMs: SETTLE_MS });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2);
    check(performance.now() - started < SETTLE_MS, () => 'ended');
  });
});

describe('#27: unexpected() writes the details of the exception to stderr before the helper exits (REQ-009, REQ-025)', { timeout: 300_000 }, () => {
  const UNCAUGHT = `export function runSession() {
  setTimeout(() => { throw new Error('first line\\nsecond line'); }, 0);
  return new Promise(() => { setInterval(() => {}, 1000); });
}`;
  const REJECTION = `export function runSession() {
  Promise.reject(new Error('first line\\nsecond line'));
  return new Promise(() => { setInterval(() => {}, 1000); });
}`;

  for (const [name, session] of [['an uncaughtException', UNCAUGHT], ['an unhandledRejection', REJECTION]] as const) {
    for (const format of ['json', 'text'] as const) {
      test(`${name} with a multi-line message (${format}): the escaped detail is one stderr line, the report is one error, exit 2`, async (t) => {
        const layout = sourceLayout(t, { session });
        const r = await runCli(layout.cli, ['check', '--format', format], { cwd: scratchProject(t, minimalProject()), timeoutMs: SETTLE_MS });
        assert.equal(r.timedOut, false);
        assert.equal(r.code, 2, r.stderr);
        assert.ok(r.stderr.includes('first line\\nsecond line'), `escaped detail on stderr: ${summarize(r.stderr)}`);
        const lines = linesOf(r.stderr);
        assert.equal(lines.length, 1, summarize(r.stderr));
        assert.match(lines[0] as string, /^kumito: error kumito\/internal /);
        if (format === 'json') {
          const report = parseReport(r.stdout);
          assert.equal(report.result, 'error');
          assert.deepEqual(report.diagnostics.map((d: any) => d.ruleId), ['kumito/internal']);
        } else {
          assert.match(r.stdout, /^kumito: error kumito\/internal /);
          assert.equal(r.stdout.match(/\d+ errors, \d+ pending approvals/g)?.length, 1, 'one report');
        }
      });
    }
  }

  test('a stderr that is closed does not delay the exit or lose the report', async (t) => {
    const layout = sourceLayout(t, { session: UNCAUGHT });
    const started = performance.now();
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()), close: ['stderr'], timeoutMs: SETTLE_MS });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2);
    check(performance.now() - started < BOUND_MS, () => `took ${Math.round(performance.now() - started)} ms`);
    assert.equal(parseReport(r.stdout).result, 'error');
  });

  /*
   * S1-2: proves the "a failure to write that line never delays the exit" clause of
   * `unexpected()` in src/cli.ts (#27) for the unexpected-exception detail line.
   *
   * Why (issue #34): `writeLine` -> `writeText` writes through
   * `Writable.prototype.write.call(process.stderr, ...)`, so a child that only replaces
   * `process.stderr.write` is never reached and the test passed without exercising the
   * failure. The stderr failure must be injected at the stream boundary that path does reach:
   * `process.stderr._write` (and `_writev`, so a buffered/corked write cannot skip it).
   *
   * How: each variant runs the CLI with a session that installs its injection, throws `boom`
   * from `setImmediate` and never resolves, so the exception owns the one report. The stderr
   * injection appends every chunk it receives to `<projectRoot>/stderr-injected` through
   * `node:fs` (a marker independent of stderr), then fails the write with an `EIO` error.
   *
   * Contract checked, per variant:
   * - Precondition: production code is unchanged (tests-only change); the session never
   *   settles, so the exit can only come from the fault path.
   * - Postcondition (all variants): the CLI exits by itself within SETTLE_MS (`timedOut` is
   *   false), elapsed < BOUND_MS, and the exit code is 2 (never 0 or 1, never a hang).
   * - Postcondition (stderr `_write` variants): the marker exists and contains the exact
   *   detail line `kumito: error kumito/internal unexpected exception: "boom"\n`, which proves
   *   the injected failure was reached for that line and not for some other write.
   * - Postcondition (stderr-only variant, stdout writable): stdout is exactly one complete JSON
   *   error report whose only diagnostic is `kumito/internal`.
   * - Invariant: variants where stdout is unavailable (write throws, accessor throws, or
   *   together with the stderr failure) stay covered and assert only exit/timing (+ marker).
   * - Not asserted: whether the marker holds only the detail line (requirements OQ-4).
   */
  test('a failure inside the writer of the detail line never turns into a hang or an exit 0 or 1 (S1-2)', async (t) => {
    const make = (setup: string): string => `
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  ${setup}
  setImmediate(() => { throw new Error('boom'); });
  return new Promise(() => { setInterval(() => {}, 1000); });
}`;
    // `writeLine` writes through `Writable.prototype.write.call(process.stderr, ...)`, so a
    // replaced `process.stderr.write` is never reached (issue #34). Only the stream boundary
    // `_write` (or `_writev` for buffered chunks) is; each chunk that reaches it is appended to a
    // marker file through `node:fs`, independent of stderr, before the write fails with EIO.
    const STDERR_FAILS = `
  const record = (text) => appendFileSync(join(config.projectRoot, 'stderr-injected'), text);
  const fail = (callback) => callback(Object.assign(new Error('inject stderr'), { code: 'EIO' }));
  process.stderr._write = (chunk, encoding, callback) => { record(String(chunk)); fail(callback); };
  process.stderr._writev = (chunks, callback) => { record(chunks.map((c) => String(c.chunk)).join('')); fail(callback); };`;
    const STDOUT_THROWS = `process.stdout.write = () => { throw new Error('inject stdout'); };`;
    const DETAIL_LINE = 'kumito: error kumito/internal unexpected exception: "boom"\n';
    type Expect = { stderrMarker: boolean; report: boolean };
    const variants: [string, string, Expect][] = [
      ['stdout.write throws', STDOUT_THROWS, { stderrMarker: false, report: false }],
      ['stderr fails at _write', STDERR_FAILS, { stderrMarker: true, report: true }],
      ['stdout throws and stderr fails at _write', `${STDOUT_THROWS}\n${STDERR_FAILS}`, { stderrMarker: true, report: false }],
      ['the stdout accessor throws', `Object.defineProperty(process, 'stdout', { configurable: true, get() { throw new Error('inject getter'); } });`, { stderrMarker: false, report: false }],
      ['the stderr accessor throws', `Object.defineProperty(process, 'stderr', { configurable: true, get() { throw new Error('inject getter'); } });`, { stderrMarker: false, report: false }],
    ];
    for (const [name, setup, expect] of variants) {
      const layout = sourceLayout(t, { session: make(setup) });
      const dir = scratchProject(t, minimalProject());
      const started = performance.now();
      const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir, timeoutMs: SETTLE_MS });
      const elapsed = performance.now() - started;
      assert.equal(r.timedOut, false, `${name}: the CLI ends by itself`);
      assert.equal(r.code, 2, `${name}: ${r.stdout}${r.stderr}`);
      check(elapsed < BOUND_MS, () => `${name}: took ${Math.round(elapsed)} ms`);
      if (expect.stderrMarker) {
        const marker = join(dir, 'stderr-injected');
        assert.equal(existsSync(marker), true, `${name}: the injected stderr failure was reached`);
        const recorded = readFileSync(marker, 'utf8');
        check(recorded.includes(DETAIL_LINE), () => `${name}: the detail line reached the injected stderr failure: ${summarize(recorded)}`);
      }
      if (expect.report) {
        const report = parseReport(r.stdout);
        assert.equal(report.result, 'error', `${name}: one complete JSON error report`);
        assert.deepEqual(report.diagnostics.map((d: any) => d.ruleId), ['kumito/internal'], `${name}: ${summarize(r.stdout)}`);
      }
    }
  });

  test('a result that makes the report fail after a fault was raised still exits 2 (S1-2)', async (t) => {
    const session = `export function runSession() { setImmediate(() => { throw new Error('boom'); }); return { diagnostics: [null], error: false }; }`;
    const layout = sourceLayout(t, { session });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()), timeoutMs: SETTLE_MS });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2, r.stdout + r.stderr);
    assert.equal(r.stdout.length === 0 || parseReport(r.stdout).result === 'error', true, 'never a pass report');
  });
});

describe('who owns the one report when a fault and a normal completion meet (S1-1, S3-1, REQ-008, REQ-009)', { timeout: 300_000 }, () => {
  const jsonErrorReport = (stdout: string): any => {
    const report = parseReport(stdout);
    assert.equal(report.result, 'error');
    assert.ok(report.diagnostics.some((d: any) => d.ruleId === 'kumito/internal'), summarize(report.diagnostics));
    return report;
  };

  test('(i) the session returns a pass result while an unhandled rejection is reported: one error report, never pass, exit 2', async (t) => {
    const session = `export function runSession() { Promise.reject(new Error('x\\ny')); return { diagnostics: [], error: false }; }`;
    for (const format of ['json', 'text'] as const) {
      const layout = sourceLayout(t, { session });
      const r = await runCli(layout.cli, ['check', '--format', format], { cwd: scratchProject(t, minimalProject()), timeoutMs: SETTLE_MS });
      assert.equal(r.timedOut, false);
      assert.equal(r.code, 2, `${format}: ${r.stdout}${r.stderr}`);
      assert.ok(r.stderr.includes('x\\ny'), 'the escaped detail is on stderr before exit');
      if (format === 'json') jsonErrorReport(r.stdout);
      else {
        assert.doesNotMatch(r.stdout, /^0 errors, 0 pending approvals\n$/);
        assert.equal(r.stdout.match(/\d+ errors, \d+ pending approvals/g)?.length, 1);
      }
    }
  });

  test(
    '(i-b) the emitter is parked on a held stderr when the fault takes ownership: one error report, the detail line, exit 2',
    { skip: process.platform === 'win32' ? 'a pipe write is synchronous on Windows, so an unread stderr blocks the whole process there' : false },
    async (t) => {
    const session = `
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const root = config.projectRoot;
  process.on('unhandledRejection', () => writeFileSync(join(root, 'fault-owned'), ''));
  process.stderr.write('p'.repeat(1 << 20) + '\\n');
  Promise.reject(new Error('x\\ny'));
  writeFileSync(join(root, 'parked'), '');
  return { diagnostics: [], error: false };
}`;
    const layout = sourceLayout(t, { session });
    const dir = scratchProject(t, minimalProject());
    const run = spawnCollected(process.execPath, [layout.cli, 'check', '--format', 'json'], { cwd: dir, env: childEnv() }, { hold: ['stderr'] });
    t.after(() => run.child.kill('SIGKILL'));
    await waitForFile(join(dir, 'parked'), run);
    await waitForFile(join(dir, 'fault-owned'), run);
    const r = await run.finish(SETTLE_MS);
    assert.equal(r.code, 2, r.stdout + r.stderr.slice(-300));
    jsonErrorReport(r.stdout);
    check(linesOf(r.stderr).some((line) => line.startsWith('kumito: error kumito/internal ') && line.includes('x\\ny')), () => `detail line: ${summarize(r.stderr.slice(-300))}`);
  },
  );

  test('(ii) the report is claimed and its stdout callback is held when an exception arrives: the detail line, at most that one report, exit 2', async (t) => {
    for (const error of [true, false]) {
      const session = `
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const root = config.projectRoot;
  const original = process.stdout.write.bind(process.stdout);
  process.on('uncaughtException', () => writeFileSync(join(root, 'fault-seen'), ''));
  process.stdout.write = (chunk, ...rest) => {
    const callback = rest.find((x) => typeof x === 'function');
    appendFileSync(join(root, 'writes'), 'w');
    original(chunk, (failure) => {
      writeFileSync(join(root, 'flushed'), '');
      setImmediate(() => { throw new Error('late\\nboom'); });
      const timer = setInterval(() => {
        if (!existsSync(join(root, 'release'))) return;
        clearInterval(timer);
        callback?.(failure);
      }, 10);
    });
    return true;
  };
  return { diagnostics: [], error: ${error} };
}`;
      const layout = sourceLayout(t, { session });
      const dir = scratchProject(t, minimalProject());
      const run = spawnCollected(process.execPath, [layout.cli, 'check', '--format', 'json'], { cwd: dir, env: childEnv() });
      t.after(() => run.child.kill('SIGKILL'));
      await waitForFile(join(dir, 'fault-seen'), run);
      fs.writeFileSync(join(dir, 'release'), '');
      const r = await run.finish(SETTLE_MS);
      assert.equal(r.code, 2, `error ${error}: ${r.stdout}${r.stderr}`);
      assert.equal(readFileSync(join(dir, 'writes'), 'utf8'), 'w', 'one stdout write: never a second report');
      const report = parseReport(r.stdout);
      assert.equal(report.result, error ? 'error' : 'pass', 'the one report is the claimed one');
      assert.ok(r.stderr.includes('late\\nboom'), `the detail is on stderr: ${summarize(r.stderr)}`);
    }
  });

  test('(S3-1) the fault side owns the report and its stdout write is held: the helper waits for it, then exactly one complete error JSON, exit 2', async (t) => {
    const session = `
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const root = config.projectRoot;
  const original = process.stdout.write.bind(process.stdout);
  process.stdout.write = (chunk, ...rest) => {
    const callback = rest.find((x) => typeof x === 'function');
    writeFileSync(join(root, 'held'), '');
    const timer = setInterval(() => {
      if (!existsSync(join(root, 'release'))) return;
      clearInterval(timer);
      original(chunk, (failure) => callback?.(failure));
    }, 10);
    return true;
  };
  setImmediate(() => { throw new Error('first line\\nsecond line'); });
  return new Promise(() => { setInterval(() => {}, 1000); });
}`;
    const layout = sourceLayout(t, { session });
    const dir = scratchProject(t, minimalProject());
    const run = spawnCollected(process.execPath, [layout.cli, 'check', '--format', 'json'], { cwd: dir, env: childEnv() });
    t.after(() => run.child.kill('SIGKILL'));
    let exited = false;
    void run.exited.then(() => {
      exited = true;
    });
    await waitForFile(join(dir, 'held'), run);
    assert.equal(exited, false, 'the helper does not exit while the report it owns is still being written');
    fs.writeFileSync(join(dir, 'release'), '');
    const r = await run.finish(SETTLE_MS);
    assert.equal(r.code, 2, r.stdout + r.stderr);
    jsonErrorReport(r.stdout);
    assert.ok(r.stderr.includes('first line\\nsecond line'));
  });

  test('(iii) a dev entry that resolves pass while an unhandled rejection is reported: exit 2, empty stdout, the detail on stderr', async (t) => {
    const dev = `export async function runDev() {
  Promise.reject(new Error('dev unhandled\\nx'));
  await new Promise((resolve) => setImmediate(resolve));
  return 'pass';
}`;
    const layout = sourceLayout(t, { dev });
    const r = await runCli(layout.cli, ['dev'], { cwd: scratchProject(t, {}), timeoutMs: SETTLE_MS });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2, r.stderr);
    assert.equal(r.stdout, '');
    assert.ok(r.stderr.includes('dev unhandled\\nx'), summarize(r.stderr));
    assert.equal(linesOf(r.stderr).length, 1);
  });
});
