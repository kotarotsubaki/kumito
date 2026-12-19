/*
 * SPEC-6 / SPEC-7: Ctrl+C ends the command with exit 2 promptly at any time, even while
 * the report is blocked on a pipe nobody reads; a helper that cannot start gives exit 2
 * with no output; I/O faults (EPIPE on stdout, a closed stderr) and internal faults give
 * exit 2 and never a raw stack trace, a second report, or a report whose `result`
 * disagrees with the exit code. REQ-018, REQ-019; C1-4 (collection from spawn time);
 * deferred plan-review findings S2-1 (late stderr writes) and S1-5 (an unused closed
 * stderr is not a fault).
 *
 * Issue #28: the supervisor now asks the helper to stop over IPC and kills it only at its
 * time limit, which these tests shorten to 1500 ms through KUMITO_TEST_LIMIT_MS (read by
 * test/helpers/supervise-entry.ts only); the cooperative path has its own tests in
 * test/interruption.test.ts.
 *
 * (a) to (c) drive the interrupt handler through test/helpers/supervise-entry.ts on every
 * platform; (d) sends a real SIGINT on POSIX. Every child is spawned with
 * spawnCollected, and every bound is measured from the trigger (or signal) to the time
 * the child's exit was seen.
 */

import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { describe, test } from 'node:test';
import { check, summarize } from './helpers/assert.ts';
import { REPO, REPO_CLI, childEnv, minimalProject, parseReport, runCli, scratchProject, sourceLayout } from './helpers/layout.ts';
import { delay, spawnCollected, within, type Collected } from './helpers/process.ts';

const ENTRY = join(REPO, 'test', 'helpers', 'supervise-entry.ts');
const BOUND_MS = 5000;
const SETTLE_MS = 60_000;

// A session that returns about 8 MB of diagnostics and then writes a marker.
const BIG_SESSION = `
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const diagnostics = [];
  for (let i = 0; i < 20000; i += 1) {
    diagnostics.push({ ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'x'.repeat(100) + i, locations: [{ file: 'src/f' + String(i).padStart(6, '0') + '.css', start: { line: 1, column: 1 }, end: { line: 1, column: 2 } }], actual: null, expected: null, fix: null });
  }
  // The marker write-started is written at the stdout write boundary: the helper has begun the report.
  const original = process.stdout.write;
  process.stdout.write = function (...args) {
    writeFileSync(join(config.projectRoot, 'write-started'), '');
    return original.apply(this, args);
  };
  writeFileSync(join(config.projectRoot, 'returned'), '');
  return { diagnostics, error: false };
}
`;

// A session that never settles and keeps its process alive.
const HANGING_SESSION = `
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  setInterval(() => {}, 1000);
  writeFileSync(join(config.projectRoot, 'returned'), '');
  return new Promise(() => {});
}
`;

/** Waits for `path` to exist; fails at once if the process exits first. */
async function waitFor(path: string, run: Collected, ms = SETTLE_MS): Promise<void> {
  let exited = false;
  void run.exited.then(() => {
    exited = true;
  });
  const until = performance.now() + ms;
  while (!existsSync(path)) {
    if (exited && !existsSync(path)) {
      throw new Error(`the process exited before ${path} appeared; stderr: ${summarize(run.text('stderr'))}`);
    }
    if (performance.now() > until) throw new Error(`timed out waiting for ${path}`);
    await delay(20);
  }
}

/**
 * stdout is empty, or it starts at the first byte of the report and holds at most one
 * JSON value: either a prefix cut off by the interrupt, or exactly one complete value.
 */
function assertAtMostOneReport(stdout: string): void {
  if (stdout === '') return;
  check(stdout.startsWith('{\n  "schemaVersion": 1,'), () => `collection starts at the report's first byte: ${summarize(stdout.slice(0, 80))}`);
  // The top-level value is the only one whose closing brace starts a line.
  const end = stdout.indexOf('\n}\n');
  check(end === -1 || end === stdout.length - 3, () => `nothing after the first value: ${summarize(stdout.slice(end, end + 80))}`);
  check(!/Unhandled|\n\s+at |Error:/.test(stdout), () => 'no error text on stdout');
}

const EXIT_OF: Record<string, number> = { pass: 0, fail: 1, error: 2 };

/**
 * SPEC-7 for a run that is not interrupted and whose helper started and whose stdout stays
 * usable: stdout is exactly one complete formatted report whose `result` agrees with the
 * exit code, and an exit 2 report is an error naming the I/O fault. Empty or partial output
 * is never allowed here (only Ctrl+C, a helper that cannot start, or a failed stdout allow it).
 */
function assertCompleteFaultReport(stdout: string, code: number | null): any {
  assertAtMostOneReport(stdout);
  const report = parseReport(stdout);
  check(EXIT_OF[report.result] === code, () => `result ${report.result} with exit ${code}`);
  if (code === 2) {
    check(
      Array.isArray(report.diagnostics) && report.diagnostics.some((d: any) => d.ruleId === 'kumito/io-error' && /^I\/O fault: /.test(d.message)),
      () => `an error report names the I/O fault: ${summarize(report.diagnostics)}`,
    );
  }
  return report;
}

describe('the stderr-fault report oracle rejects what SPEC-7 forbids (TR-1)', () => {
  const report = (result: string, diagnostics: unknown[]) =>
    JSON.stringify({ schemaVersion: 1, tool: 'kumito', version: '0.0.0', command: 'check', result, summary: { errors: diagnostics.length, pendingApprovals: 0 }, diagnostics }, null, 2) + '\n';
  const ioFault = { ruleId: 'kumito/io-error', severity: 'error', stage: 'runtime', message: 'I/O fault: EPIPE', locations: [], actual: null, expected: null, fix: null };
  const otherFault = { ...ioFault, message: 'internal fault: boom' };

  test('empty stdout with exit 2 is rejected', () => {
    assert.throws(() => assertCompleteFaultReport('', 2));
  });

  test('a truncated report with exit 2 is rejected', () => {
    const full = report('error', [ioFault]);
    for (const cut of ['{\n  "schemaVersion": 1,', full.slice(0, full.length - 3), full.slice(0, full.length - 1)]) {
      assert.throws(() => assertCompleteFaultReport(cut, 2), JSON.stringify(cut.slice(-20)));
    }
  });

  test('a report that is not the formatted single value is rejected', () => {
    const full = report('error', [ioFault]);
    assert.throws(() => assertCompleteFaultReport(full + full, 2), 'a second value');
    assert.throws(() => assertCompleteFaultReport(JSON.stringify(JSON.parse(full)) + '\n', 2), 'not JSON.stringify(value, null, 2)');
  });

  test('result and exit disagreeing, or exit 2 without the I/O fault, is rejected', () => {
    assert.throws(() => assertCompleteFaultReport(report('pass', []), 2));
    assert.throws(() => assertCompleteFaultReport(report('fail', [{ ...ioFault, ruleId: 'css/no-important' }]), 2));
    assert.throws(() => assertCompleteFaultReport(report('error', [ioFault]), 0));
    assert.throws(() => assertCompleteFaultReport(report('error', []), 2));
    assert.throws(() => assertCompleteFaultReport(report('error', [otherFault]), 2));
  });

  test('complete reports that agree with the exit code are accepted', () => {
    assert.equal(assertCompleteFaultReport(report('error', [ioFault]), 2).result, 'error');
    assert.equal(assertCompleteFaultReport(report('pass', []), 0).result, 'pass');
    assert.equal(assertCompleteFaultReport(report('fail', [{ ...ioFault, ruleId: 'css/no-important', stage: 'source' }]), 1).result, 'fail');
  });
});

describe('the test harness collects output from spawn time (C1-4)', () => {
  const WRITER = "process.stdout.write('M' + 'x'.repeat(1 << 20));";

  test('(i) a held stream gives backpressure, and after the child is killed it still starts at the first byte', async () => {
    const run = spawnCollected(process.execPath, ['-e', WRITER], { env: childEnv() }, { hold: ['stdout'] });
    let exited = false;
    void run.exited.then(() => {
      exited = true;
    });
    await delay(500);
    assert.equal(run.bytes('stdout').length, 0, 'nothing is delivered while held');
    assert.equal(exited, false, 'backpressure keeps the writer blocked');
    run.child.kill('SIGKILL');
    await within(run.exited, SETTLE_MS, 'exit');
    run.release('stdout');
    await within(run.done('stdout'), SETTLE_MS, 'stdout end');
    const out = run.bytes('stdout');
    check(out.length >= 1 && out[0] === 0x4d, () => `starts with the marker: ${summarize(out.subarray(0, 8))}`);
    check(out.subarray(1).equals(Buffer.alloc(out.length - 1, 'x')), () => 'contiguous from the first byte');
  });

  test('(i2) a held stream released while the child runs delivers every byte in order', async () => {
    const run = spawnCollected(process.execPath, ['-e', WRITER], { env: childEnv() }, { hold: ['stdout'] });
    await delay(300);
    assert.equal(run.bytes('stdout').length, 0);
    const r = await run.finish(SETTLE_MS);
    assert.equal(r.code, 0);
    assert.equal(r.stdoutBytes.length, 1 + (1 << 20));
    assert.equal(r.stdoutBytes[0], 0x4d);
  });

  test('(i3) streams that already ended count as done', async () => {
    const run = spawnCollected(process.execPath, ['-e', ''], { env: childEnv() });
    await within(run.exited, SETTLE_MS, 'exit');
    await within(run.done('stdout'), SETTLE_MS, 'stdout');
    await within(run.done('stderr'), SETTLE_MS, 'stderr');
    await within(run.done('stdout'), 1000, 'stdout again');
  });
});

describe('Ctrl+C while the command runs or its report is blocked (REQ-018)', { timeout: 300_000 }, () => {
  test('(a) Ctrl+C while the report is blocked on an unread pipe -> exit 2 within the bound, at most one partial JSON value', async (t) => {
    const layout = sourceLayout(t, { session: BIG_SESSION });
    const dir = scratchProject(t, minimalProject());
    const trigger = join(dir, 'trigger');
    const run = spawnCollected(process.execPath, [ENTRY, layout.cliUrl, trigger, '-', 'check', '--format', 'json'], { cwd: dir, env: childEnv({ KUMITO_TEST_LIMIT_MS: '1500' }) }, { hold: ['stdout', 'stderr'] });
    t.after(() => run.child.kill('SIGKILL'));
    await waitFor(join(dir, 'write-started'), run);
    const sent = performance.now();
    writeFileSync(trigger, '');
    const exit = await within(run.exited, SETTLE_MS, 'exit');
    assert.equal(exit.code, 2);
    check(exit.at - sent < BOUND_MS, () => `exit within ${BOUND_MS} ms, took ${Math.round(exit.at - sent)} ms`);
    const r = await run.finish(SETTLE_MS);
    assertAtMostOneReport(r.stdout);
    if (r.stdout !== '') {
      let complete = true;
      try {
        JSON.parse(r.stdout);
      } catch {
        complete = false;
      }
      // The interrupt came while the report was blocked, so it cannot have completed.
      assert.equal(complete, false, 'the report was cut short (exit 2 marks it unusable)');
    }
  });

  test('(b) Ctrl+C while the session never settles -> exit 2 within the bound, stdout empty', async (t) => {
    const layout = sourceLayout(t, { session: HANGING_SESSION });
    const dir = scratchProject(t, minimalProject());
    const trigger = join(dir, 'trigger');
    const run = spawnCollected(process.execPath, [ENTRY, layout.cliUrl, trigger, '-', 'check', '--format', 'json'], { cwd: dir, env: childEnv({ KUMITO_TEST_LIMIT_MS: '1500' }) }, { hold: ['stdout', 'stderr'] });
    t.after(() => run.child.kill('SIGKILL'));
    await waitFor(join(dir, 'returned'), run);
    const sent = performance.now();
    writeFileSync(trigger, '');
    const exit = await within(run.exited, SETTLE_MS, 'exit');
    assert.equal(exit.code, 2);
    check(exit.at - sent < BOUND_MS, () => `took ${Math.round(exit.at - sent)} ms`);
    const r = await run.finish(SETTLE_MS);
    assertAtMostOneReport(r.stdout);
    check(r.stdout === '' || !r.stdout.includes('"result": "pass"'), () => 'never a pass report');
  });

  test('(b2) Ctrl+C during dev -> exit 2 within the bound, no JSON on stdout', async (t) => {
    const dev = `
import { writeFileSync } from 'node:fs';
export function runDev() {
  setInterval(() => {}, 1000);
  writeFileSync('returned', '');
  return new Promise(() => {});
}
`;
    const layout = sourceLayout(t, { dev });
    const dir = scratchProject(t, minimalProject());
    const trigger = join(dir, 'trigger');
    const run = spawnCollected(process.execPath, [ENTRY, layout.cliUrl, trigger, '-', 'dev'], { cwd: dir, env: childEnv({ KUMITO_TEST_LIMIT_MS: '1500' }) }, { hold: ['stdout', 'stderr'] });
    t.after(() => run.child.kill('SIGKILL'));
    await waitFor(join(dir, 'returned'), run);
    const sent = performance.now();
    writeFileSync(trigger, '');
    const exit = await within(run.exited, SETTLE_MS, 'exit');
    assert.equal(exit.code, 2);
    check(exit.at - sent < BOUND_MS, () => `took ${Math.round(exit.at - sent)} ms`);
    const r = await run.finish(SETTLE_MS);
    assert.equal(r.stdout, '');
  });

  test('(b3) the interrupt is idempotent: a second Ctrl+C changes nothing', async (t) => {
    const layout = sourceLayout(t, { session: HANGING_SESSION });
    const dir = scratchProject(t, minimalProject());
    const script = `
const cli = await import(${JSON.stringify(layout.cliUrl)});
const h = cli.supervise(['check', '--format', 'json']);
const { existsSync } = await import('node:fs');
const timer = setInterval(() => { if (existsSync('returned')) { clearInterval(timer); h.interrupt(); h.interrupt(); } }, 20);
`;
    const run = spawnCollected(process.execPath, ['--input-type=module', '--eval', script], { cwd: dir, env: childEnv() }, { hold: ['stdout', 'stderr'] });
    t.after(() => run.child.kill('SIGKILL'));
    const r = await run.finish(SETTLE_MS);
    assert.equal(r.code, 2);
    assertAtMostOneReport(r.stdout);
  });

  test('(b4) Ctrl+C right after start, before the helper reaches the session -> exit 2 within the bound', async (t) => {
    const layout = sourceLayout(t, { session: HANGING_SESSION });
    const dir = scratchProject(t, minimalProject());
    const script = `
const cli = await import(${JSON.stringify(layout.cliUrl)});
const h = cli.supervise(['check', '--format', 'json']);
h.interrupt();
`;
    const sent = performance.now();
    const run = spawnCollected(process.execPath, ['--input-type=module', '--eval', script], { cwd: dir, env: childEnv() }, { hold: ['stdout', 'stderr'] });
    t.after(() => run.child.kill('SIGKILL'));
    const r = await run.finish(SETTLE_MS);
    assert.equal(r.code, 2);
    assertAtMostOneReport(r.stdout);
    // The bound covers Node's own startup of the supervising process as well.
    check(r.at - sent < 15_000, () => `took ${Math.round(r.at - sent)} ms`);
  });

  test('(c) a helper that cannot start, with a 30,000-control-character argument -> exit 2 promptly, no output', async (t) => {
    const dir = scratchProject(t, minimalProject());
    const missing = join(dir, 'no-such-node-binary');
    const controls = Array.from({ length: 30_000 }, (_, i) => String.fromCharCode(1 + (i % 31))).join('');
    const started = performance.now();
    const run = spawnCollected(
      process.execPath,
      [ENTRY, pathToFileURL(REPO_CLI).href, join(dir, 'never'), missing, 'check', controls],
      { cwd: dir, env: childEnv() },
      { hold: ['stdout', 'stderr'] },
    );
    t.after(() => run.child.kill('SIGKILL'));
    const exit = await within(run.exited, SETTLE_MS, 'exit');
    assert.equal(exit.code, 2);
    // The bound covers Node's own startup of the supervising process as well.
    check(exit.at - started < 15_000, () => `prompt, took ${Math.round(exit.at - started)} ms`);
    const r = await run.finish(SETTLE_MS);
    assert.equal(r.stdout, '');
    assert.equal(r.stderr, '', 'the supervisor never writes, so nothing can block');
  });

  test('(c2) a helper that cannot start with an ordinary argv -> exit 2, no output', async (t) => {
    const dir = scratchProject(t, minimalProject());
    for (const argv of [['--help'], ['check', '--format', 'json'], ['lint'], ['dev']]) {
      const run = spawnCollected(process.execPath, [ENTRY, sourceLayout(t).cliUrl, join(dir, 'never'), join(dir, 'missing-node'), ...argv], { cwd: dir, env: childEnv() }, { hold: ['stdout', 'stderr'] });
      t.after(() => run.child.kill('SIGKILL'));
      const r = await run.finish(SETTLE_MS);
      assert.equal(r.code, 2, argv.join(' '));
      assert.equal(r.stdout, '');
      assert.equal(r.stderr, '');
    }
  });

  test(
    '(d) a real SIGINT to the kumito process during the blocked write -> exit 2 within the bound',
    { skip: process.platform === 'win32' ? 'on win32 process.kill(pid, "SIGINT") terminates the target without running its handler (Node docs); (a) to (c) drive the same handler' : false },
    async (t) => {
      const layout = sourceLayout(t, { session: BIG_SESSION });
      const dir = scratchProject(t, minimalProject());
      const run = spawnCollected(process.execPath, [layout.cli, 'check', '--format', 'json'], { cwd: dir, env: childEnv() }, { hold: ['stdout', 'stderr'] });
      t.after(() => run.child.kill('SIGKILL'));
      await waitFor(join(dir, 'write-started'), run);
      const sent = performance.now();
      run.child.kill('SIGINT');
      const exit = await within(run.exited, SETTLE_MS, 'exit');
      assert.equal(exit.code, 2, `code ${exit.code} signal ${exit.signal}`);
      check(exit.at - sent < BOUND_MS, () => `took ${Math.round(exit.at - sent)} ms`);
      const r = await run.finish(SETTLE_MS);
      assertAtMostOneReport(r.stdout);
    },
  );

  test('(d2) a real SIGINT while the session hangs -> exit 2 within the bound', { skip: process.platform === 'win32' ? 'see (d)' : false }, async (t) => {
    const layout = sourceLayout(t, { session: HANGING_SESSION });
    const dir = scratchProject(t, minimalProject());
    const run = spawnCollected(process.execPath, [layout.cli, 'build'], { cwd: dir, env: childEnv() });
    t.after(() => run.child.kill('SIGKILL'));
    await waitFor(join(dir, 'returned'), run);
    const sent = performance.now();
    run.child.kill('SIGINT');
    const exit = await within(run.exited, SETTLE_MS, 'exit');
    assert.equal(exit.code, 2);
    check(exit.at - sent < BOUND_MS, () => `took ${Math.round(exit.at - sent)} ms`);
    const r = await run.finish(SETTLE_MS);
    check(!r.stdout.includes('0 errors, 0 pending approvals'), () => 'never a passing text report');
  });
});

describe('I/O and internal faults (REQ-019)', { timeout: 300_000 }, () => {
  test('(e) stdout closed by the reader during a large report -> exit 2, no stack trace on stdout', async (t) => {
    const layout = sourceLayout(t, { session: BIG_SESSION });
    const dir = scratchProject(t, minimalProject());
    const run = spawnCollected(process.execPath, [layout.cli, 'check', '--format', 'json'], { cwd: dir, env: childEnv() });
    t.after(() => run.child.kill('SIGKILL'));
    run.child.stdout?.once('data', () => run.child.stdout?.destroy());
    const r = await run.finish(SETTLE_MS);
    assert.equal(r.code, 2);
    check(r.stdout.startsWith('{'), () => `what was read is the start of the report: ${summarize(r.stdout.slice(0, 40))}`);
    check(!/Unhandled|\n\s+at |Error:/.test(r.stdout), () => 'no error text on stdout');
  });

  test('(e2) stdout closed by the reader before a text report -> exit 2', async (t) => {
    const layout = sourceLayout(t, { session: BIG_SESSION });
    const r = await runCli(layout.cli, ['build'], { cwd: scratchProject(t, minimalProject()), close: ['stdout'] });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2);
  });

  test('(f) a session that throws -> one kumito/internal, exit 2, valid JSON', async (t) => {
    const layout = sourceLayout(t, { session: `export function runSession() { throw new Error('boom\\n    at secret (x.js:1:1)'); }` });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()) });
    assert.equal(r.code, 2);
    const report = parseReport(r.stdout);
    assert.equal(report.result, 'error');
    assert.equal(report.diagnostics.length, 1);
    assert.equal(report.diagnostics[0].ruleId, 'kumito/internal');
    assert.equal(report.diagnostics[0].stage, 'runtime');
    assert.deepEqual(report.diagnostics[0].locations, []);
    assert.match(report.diagnostics[0].message, /^internal fault: /);
    assert.doesNotMatch(r.stdout, /\n\s+at secret/, 'no stack trace in the report');
  });

  test('(f2) a session that rejects asynchronously, throws a non-Error or fails outside its promise -> fault, exit 2', async (t) => {
    for (const session of [
      `export async function runSession() { await new Promise((r) => setTimeout(r, 10)); throw new Error('late'); }`,
      `export function runSession() { throw 'a string'; }`,
      `export function runSession() { throw null; }`,
      `export function runSession() { setTimeout(() => { throw new Error('uncaught'); }, 0); return new Promise(() => { setInterval(() => {}, 1000); }); }`,
      `export function runSession() { Promise.reject(new Error('unhandled')); return new Promise((r) => setTimeout(() => r({ diagnostics: [], error: false }), 200)); }`,
    ]) {
      const layout = sourceLayout(t, { session });
      const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()), timeoutMs: 30_000 });
      check(r.code === 2, () => `${session}: exit ${r.code} ${summarize(r.stdout)} ${summarize(r.stderr)}`);
      assert.equal(r.timedOut, false);
      const report = parseReport(r.stdout);
      assert.equal(report.result, 'error');
      check(report.diagnostics.some((d: any) => d.ruleId === 'kumito/internal'), () => session);
    }
  });

  test('(f3) a session that throws with the text format -> a text report with the fault, no JSON on stdout', async (t) => {
    const layout = sourceLayout(t, { session: `export function runSession() { throw new Error('boom'); }` });
    for (const args of [['build'], ['check', '--format', 'text']]) {
      const r = await runCli(layout.cli, args, { cwd: scratchProject(t, minimalProject()) });
      assert.equal(r.code, 2);
      assert.match(r.stdout, /^kumito: error kumito\/internal internal fault: /m);
      assert.match(r.stdout, /\n1 errors, 0 pending approvals\n$/);
      assert.throws(() => JSON.parse(r.stdout));
    }
  });

  test('(f4) a dev entry that throws -> exit 2, empty stdout', async (t) => {
    const layout = sourceLayout(t, { dev: `export function runDev() { throw new Error('dev boom'); }` });
    const r = await runCli(layout.cli, ['dev'], { cwd: scratchProject(t, minimalProject()) });
    assert.equal(r.code, 2);
    assert.equal(r.stdout, '');
  });

  test('(g) stderr closed by the reader; an unawaited progress write -> exit 2, never a pass report', async (t) => {
    const session = `
export function runSession() {
  process.stderr.write('progress\\n');
  return { diagnostics: [], error: false };
}
`;
    const layout = sourceLayout(t, { session });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()), close: ['stderr'] });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2);
    // No Ctrl+C, the helper started and stdout stays usable: the full error report is required.
    assert.equal(assertCompleteFaultReport(r.stdout, r.code).result, 'error');
  });

  test('(h) stderr closed; an awaited failing progress write -> exit 2 with an error report naming the I/O fault', async (t) => {
    const session = `
export async function runSession() {
  await new Promise((resolve) => process.stderr.write('progress\\n', () => resolve()));
  return { diagnostics: [], error: false };
}
`;
    const layout = sourceLayout(t, { session });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()), close: ['stderr'] });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2);
    const report = parseReport(r.stdout);
    assert.equal(report.result, 'error');
    assert.deepEqual(report.diagnostics.map((d: any) => d.ruleId), ['kumito/io-error']);
    assert.match(report.diagnostics[0].message, /^I\/O fault: /);
  });

  test('(h2) stderr closed; a failing progress write and one violation -> exit 2, result error (never fail with exit 2)', async (t) => {
    for (const awaited of [true, false]) {
      const session = `
export async function runSession() {
  ${awaited ? "await new Promise((resolve) => process.stderr.write('progress\\n', () => resolve()));" : "process.stderr.write('progress\\n');"}
  return { diagnostics: [{ ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'm', locations: [], actual: null, expected: null, fix: null }], error: false };
}
`;
      const layout = sourceLayout(t, { session });
      const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, minimalProject()), close: ['stderr'] });
      assert.equal(r.timedOut, false);
      assert.equal(r.code, 2, `awaited ${awaited}`);
      // Awaited or not, nothing interrupts the run and stdout stays usable: a complete error report.
      const report = assertCompleteFaultReport(r.stdout, r.code);
      assert.equal(report.result, 'error', `awaited ${awaited}`);
    }
  });

  test('(h3) stderr closed; progress written in text format -> exit 2, never the passing summary', async (t) => {
    const session = `export function runSession() { process.stderr.write('progress\\n'); return { diagnostics: [], error: false }; }`;
    const layout = sourceLayout(t, { session });
    const r = await runCli(layout.cli, ['build'], { cwd: scratchProject(t, minimalProject()), close: ['stderr'] });
    assert.equal(r.code, 2);
    check(!r.stdout.endsWith('0 errors, 0 pending approvals\n'), () => summarize(r.stdout));
  });

  test('(S1-5) stderr closed by the reader but never written -> a passing run still exits 0 with result pass', async (t) => {
    const layout = sourceLayout(t);
    for (const args of [['check', '--format', 'json'], ['build', '--format', 'json']]) {
      const r = await runCli(layout.cli, args, { cwd: scratchProject(t, minimalProject()), close: ['stderr'] });
      assert.equal(r.timedOut, false);
      assert.equal(r.code, 0, args.join(' '));
      assert.equal(parseReport(r.stdout).result, 'pass');
    }
    const text = await runCli(layout.cli, ['check'], { cwd: scratchProject(t, minimalProject()), close: ['stderr'] });
    assert.equal(text.code, 0);
    assert.equal(text.stdout, '0 errors, 0 pending approvals\n');
  });

  test('(S1-5b) stderr closed and unused, one violation -> exit 1, result fail', async (t) => {
    const layout = sourceLayout(t);
    const stand = { diagnostics: [{ ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'm', locations: [], actual: null, expected: null, fix: null }], error: false };
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, { ...minimalProject(), 'stand-in.json': JSON.stringify(stand) }), close: ['stderr'] });
    assert.equal(r.code, 1);
    assert.equal(parseReport(r.stdout).result, 'fail');
  });

  // S2-1: a stderr write the run issues after the session returned (on a timer, while the
  // report is held on an unread stdout) must never be followed by exit 0 or 1 if it
  // failed, a complete pass/fail report must never be followed by exit 2, and an exit 2
  // must come with a complete error report (SPEC-7; never empty or truncated JSON).
  const LATE_SESSION = `
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const root = config.projectRoot;
  const size = Number(process.env.KUMITO_TEST_DIAGNOSTICS ?? '0');
  setTimeout(() => {
    writeFileSync(join(root, 'late-issued'), '');
    process.stderr.write('progress\\n', (error) => {
      if (error) writeFileSync(join(root, 'late-failed'), String(error.code ?? error));
    });
  }, Number(process.env.KUMITO_TEST_LATE_MS ?? '0'));
  const diagnostics = [];
  for (let i = 0; i < size; i += 1) {
    diagnostics.push({ ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'x'.repeat(100) + i, locations: [{ file: 'src/f' + String(i).padStart(6, '0') + '.css', start: { line: 1, column: 1 }, end: { line: 1, column: 2 } }], actual: null, expected: null, fix: null });
  }
  writeFileSync(join(root, 'returned'), '');
  return { diagnostics, error: false };
}
`;

  for (const [label, size, lateMs] of [
    ['a passing result, write on a 0 ms timer', 0, 0],
    ['a passing result, write on a 20 ms timer', 0, 20],
    ['a multi-MB failing result, write on a 0 ms timer', 20000, 0],
    ['a multi-MB failing result, write on a 50 ms timer', 20000, 50],
    ['a multi-MB failing result, write on a 300 ms timer', 20000, 300],
  ] as const) {
    test(`(S2-1) stderr closed; a late progress write with ${label}; stdout held then released -> result and exit agree`, async (t) => {
      const layout = sourceLayout(t, { session: LATE_SESSION });
      const dir = scratchProject(t, minimalProject());
      const env = childEnv({ KUMITO_TEST_DIAGNOSTICS: String(size), KUMITO_TEST_LATE_MS: String(lateMs) });
      const run = spawnCollected(process.execPath, [layout.cli, 'check', '--format', 'json'], { cwd: dir, env }, { hold: ['stdout'], close: ['stderr'] });
      t.after(() => run.child.kill('SIGKILL'));
      await waitFor(join(dir, 'returned'), run).catch(() => {});
      await delay(1000); // the report stays blocked while the timer write is issued
      const r = await run.finish(SETTLE_MS);
      const failed = existsSync(join(dir, 'late-failed'));
      if (failed) check(r.code === 2, () => `a failed stderr write (${readFileSync(join(dir, 'late-failed'), 'utf8')}) is followed by exit ${r.code}`);
      check(r.code === 2 || r.code === (size === 0 ? 0 : 1), () => `exit ${r.code}`);
      // stdout is held and then released, never closed, and no Ctrl+C is sent: whatever the
      // exit code, stdout is one complete report agreeing with it (an exit 2 one names the I/O fault).
      assertCompleteFaultReport(r.stdout, r.code);
    });
  }
});
